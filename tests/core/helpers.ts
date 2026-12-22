import { DatabaseSync } from 'node:sqlite';
import { migrate, seedCatalogue } from '../../src/database/migrations';
import { Repository } from '../../src/database/repositories';
import { Database } from '../../src/database/sqlite';

/** The production Database class on top of Node's own SQLite. */
export function openDb(path = ':memory:') {
  const raw = new DatabaseSync(path);
  const db = new Database({
    exec: async (sql) => { raw.exec(sql); },
    run: async (sql, p) => ({ changes: Number(raw.prepare(sql).run(...p).changes) }),
    all: async <T>(sql: string, p: (string | number | null)[]) => raw.prepare(sql).all(...p).map((r) => ({ ...r })) as T[],
  });
  return { raw, db };
}

export async function openRepo(prefix = 'id', clock = { now: Date.UTC(2026, 11, 21, 6) }) {
  const { raw, db } = openDb();
  await migrate(db);
  await seedCatalogue(db);
  let n = 0;
  const repo = new Repository(db, () => `${prefix}-${++n}`, () => clock.now);
  await repo.ensureParent();
  return { raw, db, repo, clock };
}

export const kid = { nickname: 'Tuni', age: 5, avatar: '🐘', learningLang: 'bn' as const };
