import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LATEST, migrate, MIGRATIONS, seedCatalogue } from '../../src/database/migrations';
import { kid, openDb, openRepo } from './helpers';

const done = (score: number, seconds = 30) => ({ score, seconds, completed: true });

describe('migrations', () => {
  test('upgrades version 1 to the latest version and keeps the data', async () => {
    const { db } = openDb();
    await migrate(db, MIGRATIONS.slice(0, 1));
    await db.run('INSERT INTO users VALUES (?, NULL, 1, 1)', 'local');
    await db.run('INSERT INTO children VALUES (?, ?, ?, ?, ?, ?, 1, 1)', 'c1', 'local', 'Old', 6, '🦁', 'en');
    expect(await migrate(db)).toBe(LATEST);
    expect(await db.first('SELECT nickname FROM children')).toEqual({ nickname: 'Old' });
    expect(await db.first(`SELECT COUNT(*) n FROM sqlite_master WHERE name = 'sync_queue'`)).toEqual({ n: 1 });
    expect(await migrate(db)).toBe(LATEST); // running again changes nothing
  });
  test('a failing migration leaves the previous version intact', async () => {
    const { db } = openDb();
    await migrate(db);
    const bad = [...MIGRATIONS, { version: LATEST + 1, sql: 'CREATE TABLE half (id TEXT); INSERT INTO nowhere VALUES (1);' }];
    await expect(migrate(db, bad)).rejects.toThrow();
    expect(await db.first('PRAGMA user_version')).toEqual({ user_version: LATEST });
    expect(await db.first(`SELECT COUNT(*) n FROM sqlite_master WHERE name = 'half'`)).toEqual({ n: 0 });
  });
  test('refuses a database from a newer app', async () => {
    const { db } = openDb();
    await db.exec('PRAGMA user_version = 99');
    await expect(migrate(db)).rejects.toThrow('newer');
  });
  test('seeding twice does not duplicate lessons', async () => {
    const { db } = await openRepo();
    const before = await db.first('SELECT COUNT(*) n FROM lessons');
    await db.run(`DELETE FROM settings WHERE setting_key = 'catalogue'`);
    await seedCatalogue(db);
    expect(await db.first('SELECT COUNT(*) n FROM lessons')).toEqual(before);
    expect(await db.first('SELECT COUNT(*) n FROM games')).toEqual({ n: 15 });
  });
});

describe('repository', () => {
  test('data survives closing and reopening the database file', async () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lgw-')), 'a.db');
    const a = openDb(file);
    await migrate(a.db);
    await a.db.run('INSERT INTO users VALUES (?, NULL, 1, 1)', 'local');
    a.raw.close();
    const b = openDb(file);
    await migrate(b.db);
    expect(await b.db.first('SELECT id FROM users')).toEqual({ id: 'local' });
    b.raw.close();
    fs.rmSync(path.dirname(file), { recursive: true });
  });
  test('SQL in a nickname is stored as plain text; invalid input is rejected', async () => {
    const { repo } = await openRepo();
    const evil = `x'); DROP TABLE--`;
    await repo.createChild({ ...kid, nickname: evil });
    expect((await repo.children())[0]!.nickname).toBe(evil);
    await expect(repo.createChild({ ...kid, age: 12 })).rejects.toThrow();
    await expect(repo.createChild({ ...kid, nickname: '  ' })).rejects.toThrow();
  });
  test('keeps the best score and never pays stars twice', async () => {
    const { repo } = await openRepo();
    const c = await repo.createChild(kid);
    const stars = [];
    for (const s of [65, 65, 95, 20]) stars.push((await repo.recordLesson(c.id, 'bn.quiz', done(s))).stars);
    expect(stars).toEqual([2, 0, 1, 0]);
    expect((await repo.progress(c.id))[0]).toMatchObject({ score: 95, timeSpent: 120, status: 'completed' });
    expect((await repo.rewards(c.id)).filter((r) => r.type === 'star')).toHaveLength(1);
  });
  test('leaving half way stores the position but pays nothing', async () => {
    const { repo } = await openRepo();
    const c = await repo.createChild(kid);
    expect(await repo.recordLesson(c.id, 'bn.alphabet.vowels', { score: 0, seconds: 9, position: 4, completed: false })).toEqual({ stars: 0, badges: [] });
    expect((await repo.progress(c.id))[0]).toMatchObject({ lastPosition: 4, status: 'in_progress' });
  });
  test('badges and certificates come once, for the right thing', async () => {
    const { repo } = await openRepo();
    const c = await repo.createChild(kid);
    expect((await repo.recordLesson(c.id, 'bn.alphabet.vowels', done(100))).badges).toEqual(['first-step', 'letter-explorer']);
    expect((await repo.recordLesson(c.id, 'bn.alphabet.vowels', done(100))).badges).toEqual([]);
    expect((await repo.rewards(c.id)).filter((r) => r.type === 'certificate').map((r) => r.name)).toEqual(['letter-explorer']);
    let hero: string[] = [];
    for (let i = 0; i < 5; i++) hero = (await repo.recordGame(c.id, 'memory-match', 3, 90, 40)).badges;
    expect(hero).toEqual(['game-hero']);
  });
  test('deleting a child removes everything that belongs to it and nothing else', async () => {
    const { repo, db } = await openRepo();
    const a = await repo.createChild(kid);
    const b = await repo.createChild({ ...kid, nickname: 'Rafi' });
    for (const c of [a, b]) {
      await repo.recordLesson(c.id, 'drawing', done(100));
      await repo.recordGame(c.id, 'memory-match', 3, 90, 40);
      await repo.saveArt(c.id, 'drawing', null, [{ color: '#000000', width: 3, points: [[1, 2]] }]);
      await repo.setFavorite(c.id, 'poem.bn-p1', true);
      await repo.setSetting('limit', '30', c.id);
      await repo.addUsage(c.id, 60);
    }
    await repo.deleteChild(a.id);
    for (const t of ['learning_progress', 'game_results', 'rewards', 'artworks', 'favorites', 'usage_days', 'settings']) {
      expect([t, await db.first(`SELECT COUNT(*) n FROM ${t} WHERE child_id = ?`, a.id)]).toEqual([t, { n: 0 }]);
      expect((await db.first<{ n: number }>(`SELECT COUNT(*) n FROM ${t} WHERE child_id = ?`, b.id))!.n).toBeGreaterThan(0);
    }
    const mine = (await repo.dueQueue()).filter((q) => q.entityId === a.id || q.entityId.startsWith(`${a.id}:`));
    expect(mine).toEqual([expect.objectContaining({ operation: 'delete' })]);
  });
  test('art, favourites, settings and paging', async () => {
    const { repo, clock } = await openRepo();
    const c = await repo.createChild(kid);
    for (let i = 0; i < 5; i++) { clock.now++; await repo.saveArt(c.id, 'drawing', 'fish', [{ color: '#112233', width: i, points: [[i, i]] }]); }
    expect((await repo.artworks(c.id, 2, 1)).map((a) => a.strokes[0]!.width)).toEqual([3, 2]);
    await repo.setFavorite(c.id, 'x', true);
    await repo.setFavorite(c.id, 'x', true);
    expect(await repo.favorites(c.id)).toEqual(['x']);
    await repo.setSetting('k', '1');
    await repo.setSetting('k', '2');
    await repo.setSetting('k', '3', c.id);
    expect([await repo.setting('k'), await repo.setting('k', c.id)]).toEqual(['2', '3']);
  });
  test('screen time adds up per day, and extra time counts from now', async () => {
    const { repo, clock } = await openRepo();
    const c = await repo.createChild(kid);
    await repo.setSetting('limit', '30', c.id);
    await repo.addUsage(c.id, 40 * 60);
    await repo.addBonus(c.id, 15);
    const t = await repo.today(c.id);
    expect(30 + t.bonus - t.seconds / 60).toBe(15);
    clock.now += 86_400_000;
    expect(await repo.today(c.id)).toEqual({ seconds: 0, bonus: 0, activities: 0 });
    expect((await repo.report(c.id)).weekSeconds).toBe(2400);
  });
  test('report adds up lessons, languages and games', async () => {
    const { repo } = await openRepo();
    const c = await repo.createChild(kid);
    await repo.recordLesson(c.id, 'bn.quiz', done(80));
    await repo.recordLesson(c.id, 'en.quiz', done(60));
    await repo.recordGame(c.id, 'picture-quiz', 3, 70, 1);
    await repo.recordGame(c.id, 'picture-quiz', 3, 90, 1);
    const r = await repo.report(c.id);
    expect(r).toMatchObject({ completed: 2, averageScore: 70, games: [{ gameId: 'picture-quiz', plays: 2, best: 90 }], byType: [{ type: 'quiz', done: 2, score: 70 }] });
    expect(r.languages.map((l) => [l.lang, l.done])).toEqual([['bn', 1], ['en', 1], ['ar', 0], ['hi', 0]]);
  });
  test('parallel writes from several screens do not break transactions', async () => {
    const { repo } = await openRepo();
    const c = await repo.createChild(kid);
    await Promise.all(Array.from({ length: 30 }, (_, i) => (i % 3 ? repo.recordGame(c.id, 'memory-match', 1, 50, 1) : repo.addUsage(c.id, 10))));
    const r = await repo.report(c.id);
    expect([r.games[0]!.plays, r.todaySeconds]).toEqual([20, 100]);
  });
  test('erase leaves no personal data', async () => {
    const { repo, db } = await openRepo();
    const c = await repo.createChild(kid);
    await repo.recordLesson(c.id, 'bn.quiz', done(80));
    await repo.setSetting('consent', 'x');
    await repo.eraseEverything();
    for (const t of ['users', 'children', 'learning_progress', 'rewards', 'sync_queue']) expect(await db.first(`SELECT COUNT(*) n FROM ${t}`)).toEqual({ n: 0 });
    expect(await repo.setting('consent')).toBeNull();
    await repo.createChild(kid); // and the app can start again
  });
});
