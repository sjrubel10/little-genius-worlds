/** Every read and write of learning data. Screens and stores never write SQL themselves. */
import { childInputSchema, type ChildInput } from '../../content/schema';
import { starsFor } from '../../core/games';
import { BADGES, dayKey, mergeChild, mergeProgress, mergeReward, progressId, rewardId, type LearningStats } from '../../core/rules';
import type { Child, GameResult, Lang, Progress, Reward } from '../../types';
import type { Database, Tx } from '../sqlite';

export type Entity = 'children' | 'progress' | 'gameResults' | 'rewards';
export interface QueueItem { entity: Entity; entityId: string; operation: 'upsert' | 'delete'; attempts: number; changeNo: number }
export type Stroke = { color: string; width: number; erase?: boolean; points: [number, number][] };
export interface Artwork { id: string; childId: string; kind: 'drawing' | 'writing'; template: string | null; strokes: Stroke[]; createdAt: number }
export interface Report {
  completed: number; averageScore: number | null; todaySeconds: number; weekSeconds: number;
  languages: { lang: Lang; done: number; total: number }[];
  byType: { type: string; done: number; score: number }[];
  games: { gameId: string; plays: number; best: number }[];
}
export const LOCAL_PARENT = 'local';

const CHILD = `id, parent_id parentId, nickname, age, avatar, learning_lang learningLang, created_at createdAt, updated_at updatedAt`;
const PROGRESS = `id, child_id childId, lesson_id lessonId, completion_status status, score, time_spent timeSpent, last_position lastPosition, updated_at updatedAt`;
const RESULT = `id, child_id childId, game_id gameId, level, score, duration, completed_at completedAt`;
const REWARD = `id, child_id childId, reward_type type, reward_name name, points, earned_at earnedAt`;

export class Repository {
  constructor(
    readonly db: Database,
    private readonly newId: () => string,
    private readonly now: () => number = Date.now,
  ) {}

  // ---- sync queue ----
  private async enqueue(tx: Tx, entity: Entity, id: string, operation: 'upsert' | 'delete' = 'upsert') {
    await tx.run(
      `INSERT INTO sync_queue (entity, entity_id, operation) VALUES (?, ?, ?)
       ON CONFLICT(entity, entity_id) DO UPDATE SET operation = excluded.operation, attempts = 0, next_attempt_at = 0, change_no = change_no + 1`,
      entity, id, operation,
    );
  }
  dueQueue(limit = 100) {
    return this.db.all<QueueItem>(
      // Children first: their progress refers to them.
      `SELECT entity, entity_id entityId, operation, attempts, change_no changeNo FROM sync_queue
       WHERE next_attempt_at <= ? ORDER BY entity <> 'children', next_attempt_at LIMIT ?`, this.now(), limit);
  }
  async pendingCount() { return (await this.db.first<{ n: number }>('SELECT COUNT(*) n FROM sync_queue'))!.n; }
  /** Removes the item only if it did not change again while it was being uploaded. */
  async markSynced(item: QueueItem) {
    await this.db.transaction(async (tx) => {
      const { changes } = await tx.run(`DELETE FROM sync_queue WHERE entity = ? AND entity_id = ? AND change_no = ?`, item.entity, item.entityId, item.changeNo);
      const table = { progress: 'learning_progress', gameResults: 'game_results', rewards: 'rewards', children: null }[item.entity];
      if (changes && table) await tx.run(`UPDATE ${table} SET sync_status = 'synced' WHERE id = ?`, item.entityId);
    });
  }
  async markFailed(item: QueueItem, retryAt: number) {
    await this.db.run(`UPDATE sync_queue SET attempts = attempts + 1, next_attempt_at = ? WHERE entity = ? AND entity_id = ? AND change_no = ?`,
      retryAt, item.entity, item.entityId, item.changeNo);
  }
  /** Used when a parent signs in: everything already on the device is uploaded once. */
  async enqueueAll() {
    await this.db.transaction(async (tx) => {
      for (const [entity, table] of [['children', 'children'], ['progress', 'learning_progress'], ['gameResults', 'game_results'], ['rewards', 'rewards']])
        await tx.run(`INSERT OR IGNORE INTO sync_queue (entity, entity_id, operation) SELECT ?, id, 'upsert' FROM ${table}`, entity!);
    });
  }
  async clearQueue() { await this.db.run('DELETE FROM sync_queue'); }

  // ---- parent and children ----
  async ensureParent() {
    await this.db.run(`INSERT OR IGNORE INTO users (id, email, created_at, updated_at) VALUES (?, NULL, ?, ?)`, LOCAL_PARENT, this.now(), this.now());
  }
  children() { return this.db.all<Child>(`SELECT ${CHILD} FROM children ORDER BY created_at, id`); }
  child(id: string) { return this.db.first<Child>(`SELECT ${CHILD} FROM children WHERE id = ?`, id); }

  async createChild(input: ChildInput): Promise<Child> {
    const v = childInputSchema.parse(input);
    const t = this.now();
    const child: Child = { id: this.newId(), parentId: LOCAL_PARENT, ...v, createdAt: t, updatedAt: t };
    await this.ensureParent();
    await this.db.transaction(async (tx) => {
      await this.putChild(tx, child);
      await this.enqueue(tx, 'children', child.id);
    });
    return child;
  }
  async updateChild(id: string, input: ChildInput) {
    const v = childInputSchema.parse(input);
    await this.db.transaction(async (tx) => {
      await tx.run(`UPDATE children SET nickname = ?, age = ?, avatar = ?, learning_lang = ?, updated_at = ? WHERE id = ?`,
        v.nickname, v.age, v.avatar, v.learningLang, this.now(), id);
      await this.enqueue(tx, 'children', id);
    });
  }
  private putChild(tx: Tx, c: Child) {
    return tx.run(
      `INSERT INTO children (id, parent_id, nickname, age, avatar, learning_lang, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET nickname = excluded.nickname, age = excluded.age, avatar = excluded.avatar,
         learning_lang = excluded.learning_lang, created_at = excluded.created_at, updated_at = excluded.updated_at`,
      c.id, LOCAL_PARENT, c.nickname, c.age, c.avatar, c.learningLang, c.createdAt, c.updatedAt);
  }
  /** Foreign keys cascade, so progress, rewards, drawings and usage go too. */
  async deleteChild(id: string, fromCloud = false) {
    await this.db.transaction(async (tx) => {
      await tx.run('DELETE FROM children WHERE id = ?', id);
      await tx.run(`DELETE FROM sync_queue WHERE entity_id = ? OR substr(entity_id, 1, length(?) + 1) = ? || ':'`, id, id, id);
      if (!fromCloud) await this.enqueue(tx, 'children', id, 'delete');
    });
  }
  async eraseEverything() {
    await this.db.transaction(async (tx) => {
      await tx.run('DELETE FROM users');
      await tx.run('DELETE FROM sync_queue');
      await tx.run('DELETE FROM downloads');
      await tx.run(`DELETE FROM settings WHERE setting_key <> 'catalogue'`);
    });
  }

  // ---- learning ----
  progress(childId: string) { return this.db.all<Progress>(`SELECT ${PROGRESS} FROM learning_progress WHERE child_id = ?`, childId); }

  /** Stores the best result, pays out stars and badges, and returns what is new. */
  async recordLesson(childId: string, lessonId: string, r: { score: number; seconds: number; position?: number; completed: boolean }) {
    return this.db.transaction(async (tx) => {
      const id = progressId(childId, lessonId);
      const old = await tx.first<Progress>(`SELECT ${PROGRESS} FROM learning_progress WHERE id = ?`, id);
      const next: Progress = {
        id, childId, lessonId,
        status: r.completed || old?.status === 'completed' ? 'completed' : 'in_progress',
        score: Math.max(old?.score ?? 0, Math.round(r.score)),
        timeSpent: (old?.timeSpent ?? 0) + Math.max(0, Math.round(r.seconds)),
        lastPosition: r.position ?? old?.lastPosition ?? 0,
        updatedAt: this.now(),
      };
      await this.putProgress(tx, next, 'pending');
      await this.enqueue(tx, 'progress', id);
      if (!r.completed) return { stars: 0, badges: [] as string[] };
      return this.payOut(tx, childId, lessonId, next.score);
    });
  }

  async recordGame(childId: string, gameId: string, level: number, score: number, seconds: number) {
    return this.db.transaction(async (tx) => {
      const g: GameResult = { id: `${childId}:${this.newId()}`, childId, gameId, level, score: Math.round(score), duration: Math.round(seconds), completedAt: this.now() };
      await this.putResult(tx, g, 'pending');
      await this.enqueue(tx, 'gameResults', g.id);
      return this.payOut(tx, childId, `game.${gameId}.${level}`, score);
    });
  }

  private async payOut(tx: Tx, childId: string, source: string, score: number) {
    const t = this.now();
    await tx.run(
      `INSERT INTO usage_days (child_id, day, activities) VALUES (?, ?, 1) ON CONFLICT(child_id, day) DO UPDATE SET activities = activities + 1`,
      childId, dayKey(t));
    const stars = starsFor(score);
    const id = rewardId(childId, 'star', source);
    const had = (await tx.first<{ points: number }>('SELECT points FROM rewards WHERE id = ?', id))?.points ?? 0;
    if (stars > had) await this.give(tx, { id, childId, type: 'star', name: source, points: stars, earnedAt: t });
    const stats = await this.stats(tx, childId);
    const badges: string[] = [];
    for (const b of BADGES) {
      const bid = rewardId(childId, 'badge', b.id);
      if (!b.earned(stats) || (await tx.first('SELECT id FROM rewards WHERE id = ?', bid))) continue;
      await this.give(tx, { id: bid, childId, type: 'badge', name: b.id, points: 0, earnedAt: t });
      if (b.certificate) await this.give(tx, { id: rewardId(childId, 'certificate', b.id), childId, type: 'certificate', name: b.id, points: 0, earnedAt: t });
      badges.push(b.id);
    }
    return { stars: Math.max(0, stars - had), badges };
  }
  private async give(tx: Tx, r: Reward) {
    await this.putReward(tx, r, 'pending');
    await this.enqueue(tx, 'rewards', r.id);
  }
  private async stats(tx: Tx, childId: string): Promise<LearningStats> {
    const types = await tx.all<{ type: string; n: number }>(
      `SELECT l.lesson_type type, COUNT(*) n FROM learning_progress p JOIN lessons l ON l.id = p.lesson_id
       WHERE p.child_id = ? AND p.completion_status = 'completed' GROUP BY l.lesson_type`, childId);
    const games = (await tx.first<{ n: number }>('SELECT COUNT(*) n FROM game_results WHERE child_id = ?', childId))!.n;
    const stars = (await tx.first<{ n: number }>(`SELECT IFNULL(SUM(points), 0) n FROM rewards WHERE child_id = ? AND reward_type = 'star'`, childId))!.n;
    return { completed: types.reduce((s, x) => s + x.n, 0), byType: Object.fromEntries(types.map((x) => [x.type, x.n])), games, stars };
  }

  rewards(childId: string) { return this.db.all<Reward>(`SELECT ${REWARD} FROM rewards WHERE child_id = ? ORDER BY earned_at DESC, id`, childId); }

  private putProgress(tx: Tx, p: Progress, sync: string) {
    return tx.run(
      `INSERT INTO learning_progress (id, child_id, lesson_id, completion_status, score, time_spent, last_position, updated_at, sync_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET completion_status = excluded.completion_status, score = excluded.score, time_spent = excluded.time_spent,
         last_position = excluded.last_position, updated_at = excluded.updated_at, sync_status = excluded.sync_status`,
      p.id, p.childId, p.lessonId, p.status, p.score, p.timeSpent, p.lastPosition, p.updatedAt, sync);
  }
  private putResult(tx: Tx, g: GameResult, sync: string) {
    return tx.run(
      `INSERT OR IGNORE INTO game_results (id, child_id, game_id, level, score, duration, completed_at, sync_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      g.id, g.childId, g.gameId, g.level, g.score, g.duration, g.completedAt, sync);
  }
  private putReward(tx: Tx, r: Reward, sync: string) {
    return tx.run(
      `INSERT INTO rewards (id, child_id, reward_type, reward_name, points, earned_at, sync_status) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET points = excluded.points, earned_at = excluded.earned_at, sync_status = excluded.sync_status`,
      r.id, r.childId, r.type, r.name, r.points, r.earnedAt, sync);
  }

  // ---- cloud side ----
  record(entity: Entity, id: string): Promise<Child | Progress | GameResult | Reward | null> {
    switch (entity) {
      case 'children': return this.child(id);
      case 'progress': return this.db.first<Progress>(`SELECT ${PROGRESS} FROM learning_progress WHERE id = ?`, id);
      case 'gameResults': return this.db.first<GameResult>(`SELECT ${RESULT} FROM game_results WHERE id = ?`, id);
      case 'rewards': return this.db.first<Reward>(`SELECT ${REWARD} FROM rewards WHERE id = ?`, id);
    }
  }
  /** Merges a downloaded record. Older cloud data never replaces newer local data. */
  async applyRemote(entity: Entity, value: Child | Progress | GameResult | Reward) {
    await this.ensureParent();
    await this.db.transaction(async (tx) => {
      if (entity === 'children') {
        const c = value as Child;
        // Deleted here but not yet uploaded: the deletion wins.
        if (await tx.first(`SELECT 1 FROM sync_queue WHERE entity = 'children' AND entity_id = ? AND operation = 'delete'`, c.id)) return;
        const mine = await tx.first<Child>(`SELECT ${CHILD} FROM children WHERE id = ?`, c.id);
        await this.putChild(tx, mine ? mergeChild(mine, { ...c, parentId: LOCAL_PARENT }) : c);
        return;
      }
      const childId = (value as Progress).childId;
      if (!(await tx.first('SELECT 1 FROM children WHERE id = ?', childId))) return;
      if (entity === 'progress') {
        const p = value as Progress;
        const mine = await tx.first<Progress>(`SELECT ${PROGRESS} FROM learning_progress WHERE id = ?`, p.id);
        await this.putProgress(tx, mine ? mergeProgress(mine, p) : p, 'synced');
      } else if (entity === 'rewards') {
        const r = value as Reward;
        const mine = await tx.first<Reward>(`SELECT ${REWARD} FROM rewards WHERE id = ?`, r.id);
        await this.putReward(tx, mine ? mergeReward(mine, r) : r, 'synced');
      } else await this.putResult(tx, value as GameResult, 'synced');
    });
  }

  // ---- screen time and goals ----
  async addUsage(childId: string, seconds: number) {
    await this.db.run(
      `INSERT INTO usage_days (child_id, day, seconds) SELECT id, ?, ? FROM children WHERE id = ?
       ON CONFLICT(child_id, day) DO UPDATE SET seconds = seconds + excluded.seconds`, dayKey(this.now()), Math.round(seconds), childId);
  }
  async addBonus(childId: string, minutes: number) {
    await this.db.run(
      `INSERT INTO usage_days (child_id, day, bonus_minutes) VALUES (?, ?, ?)
       ON CONFLICT(child_id, day) DO UPDATE SET bonus_minutes = MAX(bonus_minutes, seconds / 60 - ?) + excluded.bonus_minutes`,
      childId, dayKey(this.now()), minutes, Number((await this.setting('limit', childId)) ?? 0));
  }
  async today(childId: string) {
    return (await this.db.first<{ seconds: number; bonus: number; activities: number }>(
      `SELECT seconds, bonus_minutes bonus, activities FROM usage_days WHERE child_id = ? AND day = ?`, childId, dayKey(this.now())))
      ?? { seconds: 0, bonus: 0, activities: 0 };
  }

  // ---- settings, favourites, art, downloads ----
  async setting(key: string, childId: string | null = null) {
    return (await this.db.first<{ v: string }>(`SELECT setting_value v FROM settings WHERE IFNULL(child_id, '') = ? AND setting_key = ?`, childId ?? '', key))?.v ?? null;
  }
  async setSetting(key: string, value: string, childId: string | null = null) {
    await this.db.run(
      `INSERT INTO settings (child_id, setting_key, setting_value) VALUES (?, ?, ?)
       ON CONFLICT(IFNULL(child_id, ''), setting_key) DO UPDATE SET setting_value = excluded.setting_value`, childId, key, value);
  }
  async favorites(childId: string) {
    return (await this.db.all<{ id: string }>('SELECT content_id id FROM favorites WHERE child_id = ?', childId)).map((r) => r.id);
  }
  async setFavorite(childId: string, contentId: string, on: boolean) {
    await this.db.run(on ? 'INSERT OR IGNORE INTO favorites (child_id, content_id) VALUES (?, ?)' : 'DELETE FROM favorites WHERE child_id = ? AND content_id = ?', childId, contentId);
  }
  async saveArt(childId: string, kind: Artwork['kind'], template: string | null, strokes: Stroke[]) {
    const id = this.newId();
    await this.db.run(`INSERT INTO artworks (id, child_id, kind, template, strokes_json, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
      id, childId, kind, template, JSON.stringify(strokes), this.now());
    return id;
  }
  async artworks(childId: string, limit = 20, offset = 0): Promise<Artwork[]> {
    const rows = await this.db.all<Omit<Artwork, 'strokes'> & { json: string }>(
      `SELECT id, child_id childId, kind, template, strokes_json json, created_at createdAt FROM artworks
       WHERE child_id = ? ORDER BY created_at DESC, id LIMIT ? OFFSET ?`, childId, limit, offset);
    return rows.map(({ json, ...r }) => ({ ...r, strokes: JSON.parse(json) as Stroke[] }));
  }
  async deleteArt(id: string) { await this.db.run('DELETE FROM artworks WHERE id = ?', id); }

  downloads() {
    return this.db.all<{ contentId: string; path: string; size: number; status: string; version: number }>(
      `SELECT content_id contentId, file_path path, file_size size, download_status status, version FROM downloads`);
  }
  async saveDownload(d: { contentId: string; path: string; size: number; status: string; version: number }) {
    await this.db.run(
      `INSERT INTO downloads (id, content_id, file_path, file_size, download_status, version) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(content_id) DO UPDATE SET file_path = excluded.file_path, file_size = excluded.file_size,
         download_status = excluded.download_status, version = excluded.version`,
      d.contentId, d.contentId, d.path, d.size, d.status, d.version);
  }
  async removeDownload(contentId: string) { await this.db.run('DELETE FROM downloads WHERE content_id = ?', contentId); }

  // ---- parent report ----
  async report(childId: string): Promise<Report> {
    const weekStart = dayKey(this.now() - 6 * 86_400_000);
    const sum = await this.db.first<{ n: number; avg: number | null }>(
      `SELECT COUNT(*) n, AVG(score) avg FROM learning_progress WHERE child_id = ? AND completion_status = 'completed'`, childId);
    const week = await this.db.first<{ s: number }>('SELECT IFNULL(SUM(seconds), 0) s FROM usage_days WHERE child_id = ? AND day >= ?', childId, weekStart);
    return {
      completed: sum!.n,
      averageScore: sum!.avg === null ? null : Math.round(sum!.avg),
      todaySeconds: (await this.today(childId)).seconds,
      weekSeconds: week!.s,
      languages: await this.db.all(
        `SELECT g.code lang, COUNT(p.id) done, COUNT(*) total FROM lessons l JOIN languages g ON g.id = l.language_id
         LEFT JOIN learning_progress p ON p.lesson_id = l.id AND p.child_id = ? AND p.completion_status = 'completed'
         GROUP BY g.id ORDER BY g.id`, childId),
      byType: await this.db.all(
        `SELECT l.lesson_type type, COUNT(*) done, ROUND(AVG(p.score)) score FROM learning_progress p JOIN lessons l ON l.id = p.lesson_id
         WHERE p.child_id = ? AND p.completion_status = 'completed' GROUP BY l.lesson_type ORDER BY done DESC`, childId),
      games: await this.db.all(
        `SELECT game_id gameId, COUNT(*) plays, MAX(score) best FROM game_results WHERE child_id = ? GROUP BY game_id ORDER BY plays DESC`, childId),
    };
  }
}
