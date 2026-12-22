import { mergeChild, mergeProgress, mergeReward } from '../../src/core/rules';
import type { Entity } from '../../src/database/repositories';
import { SyncEngine, type CloudGateway, type PullPage, type SyncRecord } from '../../src/services/sync/engine';
import type { Child, Progress, Reward } from '../../src/types';
import { kid, openRepo } from './helpers';

/** In-memory cloud with the same merge rules and tombstones as FirestoreGateway. */
class FakeCloud implements CloudGateway {
  data = new Map<string, { entity: Entity; value: SyncRecord; at: number }>();
  dead = new Map<string, number>();
  clock = 0;
  pushes = 0;
  offline = false;
  /** Saves the data, then loses the reply. */
  dropReplies = 0;
  onPush: (() => Promise<void>) | null = null;
  private check() { if (this.offline) throw new Error('offline'); }
  async push(entity: Entity, value: SyncRecord) {
    this.check();
    this.pushes++;
    await this.onPush?.();
    if (this.dead.has('childId' in value ? value.childId : value.id)) return 'deleted' as const;
    const key = `${entity}/${value.id}`;
    const old = this.data.get(key)?.value;
    let next = value;
    if (old && entity === 'progress') next = mergeProgress(old as Progress, value as Progress);
    else if (old && entity === 'children') next = mergeChild(old as Child, value as Child);
    else if (old && entity === 'rewards') next = mergeReward(old as Reward, value as Reward);
    else if (old) next = old;
    this.data.set(key, { entity, value: next, at: ++this.clock });
    if (this.dropReplies > 0) { this.dropReplies--; throw new Error('timeout'); }
    return 'ok' as const;
  }
  async deleteChild(id: string) {
    this.check();
    this.dead.set(id, ++this.clock);
    for (const [k, v] of this.data) if (v.value.id === id || ('childId' in v.value && v.value.childId === id)) this.data.delete(k);
  }
  async pull(cursor: string | null): Promise<PullPage> {
    this.check();
    const since = Number(cursor ?? 0);
    return {
      records: [...this.data.values()].filter((d) => d.at > since).map(({ entity, value }) => ({ entity, value })),
      deletedChildren: [...this.dead].filter(([, at]) => at > since).map(([id]) => id),
      cursor: String(this.clock),
    };
  }
}
const device = async (cloud: FakeCloud, name: string) => {
  const d = await openRepo(name);
  return { ...d, engine: new SyncEngine(d.repo, cloud, () => d.clock.now) };
};
const quiz = (score: number) => ({ score, seconds: 10, completed: true });

test('a second device receives the profile, progress and rewards', async () => {
  const cloud = new FakeCloud();
  const [a, b] = [await device(cloud, 'a'), await device(cloud, 'b')];
  const c = await a.repo.createChild(kid);
  await a.repo.recordLesson(c.id, 'bn.quiz', quiz(90));
  await a.engine.sync();
  expect(await a.repo.pendingCount()).toBe(0);
  await b.engine.sync();
  expect(await b.repo.children()).toMatchObject([{ id: c.id, nickname: 'Tuni' }]);
  expect(await b.repo.progress(c.id)).toMatchObject([{ score: 90 }]);
  expect(await b.repo.rewards(c.id)).toEqual(await a.repo.rewards(c.id));
});

test('two offline devices end up identical and nobody loses progress', async () => {
  const cloud = new FakeCloud();
  const [a, b] = [await device(cloud, 'a'), await device(cloud, 'b')];
  const c = await a.repo.createChild(kid);
  await a.engine.sync();
  await b.engine.sync();
  a.clock.now += 1000;
  b.clock.now += 5000;
  await a.repo.recordLesson(c.id, 'bn.quiz', quiz(95));
  await b.repo.recordLesson(c.id, 'bn.quiz', { score: 40, seconds: 10, position: 3, completed: false });
  for (const d of [a, b, a, b]) await d.engine.sync();
  const [pa, pb] = [await a.repo.progress(c.id), await b.repo.progress(c.id)];
  expect(pa).toEqual(pb);
  expect(pa[0]).toMatchObject({ score: 95, status: 'completed', lastPosition: 3 });
});

test('older cloud data does not replace a newer local profile', async () => {
  const a = await device(new FakeCloud(), 'a');
  const c = await a.repo.createChild(kid);
  a.clock.now += 10;
  await a.repo.updateChild(c.id, { ...kid, nickname: 'New' });
  await a.repo.applyRemote('children', { ...c, nickname: 'Stale' });
  expect((await a.repo.child(c.id))!.nickname).toBe('New');
});

test('offline: work is kept and retried later', async () => {
  const cloud = new FakeCloud();
  const a = await device(cloud, 'a');
  await a.repo.createChild(kid);
  cloud.offline = true;
  await expect(a.engine.sync()).rejects.toThrow('offline'); // one item fails, then the pull fails as well
  expect(await a.repo.pendingCount()).toBe(1);
  expect(await a.repo.dueQueue()).toHaveLength(0);
  cloud.offline = false;
  a.clock.now += 5000;
  expect(await a.engine.sync()).toMatchObject({ pushed: 1, failed: 0 });
  expect(await a.repo.pendingCount()).toBe(0);
});

test('a lost reply leads to a second upload but not to duplicates', async () => {
  const cloud = new FakeCloud();
  const a = await device(cloud, 'a');
  const c = await a.repo.createChild(kid);
  await a.engine.sync();
  await a.repo.recordGame(c.id, 'memory-match', 3, 90, 5);
  cloud.dropReplies = 2;
  await a.engine.sync();
  a.clock.now += 60_000;
  await a.engine.sync();
  expect([...cloud.data.values()].filter((d) => d.entity === 'gameResults')).toHaveLength(1);
  expect((await a.repo.report(c.id)).games[0]!.plays).toBe(1);
  expect(await a.repo.pendingCount()).toBe(0);
});

test('a change made during an upload is uploaded too', async () => {
  const cloud = new FakeCloud();
  const a = await device(cloud, 'a');
  const c = await a.repo.createChild(kid);
  cloud.onPush = async () => {
    cloud.onPush = null;
    a.clock.now++;
    await a.repo.updateChild(c.id, { ...kid, nickname: 'Later' });
  };
  await a.engine.sync();
  expect(cloud.data.get(`children/${c.id}`)!.value).toMatchObject({ nickname: 'Later' });
});

test('syncs started together share one run', async () => {
  const cloud = new FakeCloud();
  const a = await device(cloud, 'a');
  await a.repo.createChild(kid);
  await Promise.all([a.engine.sync(), a.engine.sync(), a.engine.sync()]);
  expect(cloud.pushes).toBe(1);
});

test('a deleted child disappears everywhere and cannot come back', async () => {
  const cloud = new FakeCloud();
  const [a, b] = [await device(cloud, 'a'), await device(cloud, 'b')];
  const c = await a.repo.createChild(kid);
  await a.engine.sync();
  await b.engine.sync();
  await b.repo.recordLesson(c.id, 'bn.quiz', quiz(90)); // b is offline while a deletes
  await a.repo.deleteChild(c.id);
  await a.engine.sync();
  expect(cloud.data.size).toBe(0);
  await b.engine.sync();
  expect(await b.repo.children()).toEqual([]);
  expect(cloud.data.size).toBe(0);
  await a.engine.sync();
  expect(await a.repo.children()).toEqual([]);
  expect(await b.repo.pendingCount()).toBe(0);
});
