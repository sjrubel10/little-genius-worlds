import { randomUUID } from 'expo-crypto';
import * as SQLite from 'expo-sqlite';
import { migrate, seedCatalogue } from './migrations';
import { Repository } from './repositories';
import { Database } from './sqlite';

let repo: Repository | null = null;

/**
 * In a browser only one page can hold the database file, and after a reload the old page may
 * let go of it a moment later. Wait for it instead of showing an error.
 */
async function openFile(): Promise<SQLite.SQLiteDatabase> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await SQLite.openDatabaseAsync('little-genius.db');
    } catch (e) {
      if (attempt === 20 || !/createSyncAccessHandle/.test(String(e))) throw e;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
}

export async function openRepository(): Promise<Repository> {
  if (repo) return repo;
  const native = await openFile();
  const db = new Database({
    exec: (sql) => native.execAsync(sql),
    run: (sql, params) => native.runAsync(sql, params),
    all: <T>(sql: string, params: (string | number | null)[]) => native.getAllAsync<T>(sql, params),
  });
  await migrate(db);
  await seedCatalogue(db);
  repo = new Repository(db, randomUUID);
  await repo.ensureParent();
  return repo;
}

/** For screens: the root layout only renders them once the database is open. */
export function getRepo(): Repository {
  if (!repo) throw new Error('Database is not open yet');
  return repo;
}
