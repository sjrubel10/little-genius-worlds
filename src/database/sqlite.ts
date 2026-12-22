/** Thin async layer over a SQLite driver. expo-sqlite in the app, node:sqlite in tests. */
export type Param = string | number | null;

export interface Driver {
  exec(sql: string): Promise<void>;
  run(sql: string, params: Param[]): Promise<{ changes: number }>;
  all<T>(sql: string, params: Param[]): Promise<T[]>;
}

export interface Tx {
  run(sql: string, ...params: Param[]): Promise<{ changes: number }>;
  all<T>(sql: string, ...params: Param[]): Promise<T[]>;
  first<T>(sql: string, ...params: Param[]): Promise<T | null>;
}

/**
 * All access goes through one queue. SQLite has a single connection here, so without it a
 * query from another screen could slip into (and be rolled back with) an open transaction.
 */
export class Database implements Tx {
  private tail: Promise<unknown> = Promise.resolve();
  private readonly raw: Tx;

  constructor(private readonly driver: Driver) {
    this.raw = {
      run: (sql, ...p) => driver.run(sql, p),
      all: <T>(sql: string, ...p: Param[]) => driver.all<T>(sql, p),
      first: async <T>(sql: string, ...p: Param[]) => (await driver.all<T>(sql, p))[0] ?? null,
    };
  }

  private queue<T>(job: () => Promise<T>): Promise<T> {
    const result = this.tail.then(job);
    this.tail = result.catch(() => undefined);
    return result;
  }

  run(sql: string, ...p: Param[]) { return this.queue(() => this.raw.run(sql, ...p)); }
  all<T>(sql: string, ...p: Param[]) { return this.queue(() => this.raw.all<T>(sql, ...p)); }
  first<T>(sql: string, ...p: Param[]) { return this.queue(() => this.raw.first<T>(sql, ...p)); }
  exec(sql: string) { return this.queue(() => this.driver.exec(sql)); }

  /** Inside `work`, use only the `tx` argument; calling the Database again would wait forever. */
  transaction<T>(work: (tx: Tx, exec: (sql: string) => Promise<void>) => Promise<T>): Promise<T> {
    return this.queue(async () => {
      await this.driver.exec('BEGIN');
      try {
        const value = await work(this.raw, (sql) => this.driver.exec(sql));
        await this.driver.exec('COMMIT');
        return value;
      } catch (e) {
        await this.driver.exec('ROLLBACK');
        throw e;
      }
    });
  }
}
