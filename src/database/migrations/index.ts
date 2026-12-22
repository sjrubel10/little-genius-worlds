import { buildLessons } from '../../content';
import { GAMES } from '../../core/games';
import type { Database } from '../sqlite';

export interface Migration { version: number; sql: string }

/** Never edit a released migration: add a new one. */
export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    sql: `
CREATE TABLE users (
  id TEXT PRIMARY KEY NOT NULL, email TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE children (
  id TEXT PRIMARY KEY NOT NULL,
  parent_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL CHECK (length(nickname) BETWEEN 1 AND 20),
  age INTEGER NOT NULL CHECK (age BETWEEN 1 AND 10),
  avatar TEXT NOT NULL,
  learning_lang TEXT NOT NULL,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX idx_children_parent ON children(parent_id);
CREATE TABLE languages (
  id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('ltr','rtl'))
);
INSERT INTO languages (id, code, name, direction) VALUES
  (1,'bn','বাংলা','ltr'), (2,'en','English','ltr'), (3,'ar','العربية','rtl'), (4,'hi','हिन्दी','ltr');
CREATE TABLE lessons (
  id TEXT PRIMARY KEY NOT NULL,
  language_id INTEGER REFERENCES languages(id),
  age_min INTEGER NOT NULL, age_max INTEGER NOT NULL,
  title TEXT NOT NULL, description TEXT, lesson_type TEXT NOT NULL, difficulty INTEGER NOT NULL,
  content_json TEXT, asset_path TEXT, is_downloaded INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX idx_lessons_lookup ON lessons(language_id, lesson_type, age_min);
CREATE TABLE learning_progress (
  id TEXT PRIMARY KEY NOT NULL,
  child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL,
  completion_status TEXT NOT NULL CHECK (completion_status IN ('in_progress','completed')),
  score INTEGER NOT NULL DEFAULT 0, time_spent INTEGER NOT NULL DEFAULT 0,
  last_position INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL,
  sync_status TEXT NOT NULL DEFAULT 'pending',
  UNIQUE (child_id, lesson_id)
);
CREATE TABLE games (
  id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, language_id INTEGER REFERENCES languages(id),
  age_min INTEGER NOT NULL, age_max INTEGER NOT NULL, difficulty INTEGER NOT NULL, content_json TEXT
);
CREATE TABLE game_results (
  id TEXT PRIMARY KEY NOT NULL,
  child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  game_id TEXT NOT NULL, level INTEGER NOT NULL, score INTEGER NOT NULL, duration INTEGER NOT NULL,
  completed_at INTEGER NOT NULL, sync_status TEXT NOT NULL DEFAULT 'pending'
);
CREATE INDEX idx_results_child ON game_results(child_id, game_id, completed_at);
CREATE TABLE rewards (
  id TEXT PRIMARY KEY NOT NULL,
  child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  reward_type TEXT NOT NULL CHECK (reward_type IN ('star','badge','certificate')),
  reward_name TEXT NOT NULL, points INTEGER NOT NULL DEFAULT 0, earned_at INTEGER NOT NULL,
  sync_status TEXT NOT NULL DEFAULT 'pending'
);
CREATE INDEX idx_rewards_child ON rewards(child_id, earned_at);
CREATE TABLE downloads (
  id TEXT PRIMARY KEY NOT NULL, content_id TEXT NOT NULL UNIQUE, file_path TEXT NOT NULL,
  file_size INTEGER NOT NULL, download_status TEXT NOT NULL, version INTEGER NOT NULL
);
CREATE TABLE settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  child_id TEXT REFERENCES children(id) ON DELETE CASCADE,
  setting_key TEXT NOT NULL, setting_value TEXT NOT NULL
);
CREATE UNIQUE INDEX idx_settings_key ON settings(IFNULL(child_id, ''), setting_key);`,
  },
  {
    version: 2,
    sql: `
CREATE TABLE sync_queue (
  entity TEXT NOT NULL, entity_id TEXT NOT NULL, operation TEXT NOT NULL CHECK (operation IN ('upsert','delete')),
  attempts INTEGER NOT NULL DEFAULT 0, next_attempt_at INTEGER NOT NULL DEFAULT 0, change_no INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (entity, entity_id)
);
CREATE INDEX idx_queue_due ON sync_queue(next_attempt_at);
CREATE TABLE usage_days (
  child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  day TEXT NOT NULL, seconds INTEGER NOT NULL DEFAULT 0, bonus_minutes INTEGER NOT NULL DEFAULT 0,
  activities INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (child_id, day)
);
CREATE TABLE favorites (
  child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  content_id TEXT NOT NULL, PRIMARY KEY (child_id, content_id)
);
CREATE TABLE artworks (
  id TEXT PRIMARY KEY NOT NULL,
  child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, template TEXT, strokes_json TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX idx_artworks_child ON artworks(child_id, created_at);`,
  },
];

export const LATEST = MIGRATIONS.at(-1)!.version;

export async function migrate(db: Database, migrations = MIGRATIONS): Promise<number> {
  await db.exec('PRAGMA foreign_keys = ON');
  const current = (await db.first<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  const latest = migrations.at(-1)?.version ?? 0;
  if (current > latest) throw new Error(`Database version ${current} is newer than this app (${latest})`);
  for (const m of migrations) {
    if (m.version <= current) continue;
    // user_version is part of the transaction, so a crash cannot leave a half-applied step.
    await db.transaction(async (_tx, exec) => {
      await exec(m.sql);
      await exec(`PRAGMA user_version = ${m.version}`);
    });
  }
  return latest;
}

/** Bump when bundled lessons or games change. */
export const CATALOGUE_VERSION = 1;

export async function seedCatalogue(db: Database, now = Date.now()) {
  await db.transaction(async (tx) => {
    const seen = await tx.first<{ v: string }>(`SELECT setting_value v FROM settings WHERE child_id IS NULL AND setting_key = 'catalogue'`);
    if (seen?.v === String(CATALOGUE_VERSION)) return;
    for (const l of buildLessons())
      await tx.run(
        `INSERT INTO lessons (id, language_id, age_min, age_max, title, lesson_type, difficulty, created_at, updated_at)
         VALUES (?, (SELECT id FROM languages WHERE code = ?), ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET age_min = excluded.age_min, age_max = excluded.age_max, title = excluded.title,
           lesson_type = excluded.lesson_type, difficulty = excluded.difficulty, updated_at = excluded.updated_at`,
        l.id, l.lang, l.ageMin, l.ageMax, l.title, l.type, l.difficulty, now, now,
      );
    for (const g of GAMES)
      await tx.run(
        `INSERT INTO games (id, title, age_min, age_max, difficulty) VALUES (?, ?, ?, 10, ?)
         ON CONFLICT(id) DO UPDATE SET age_min = excluded.age_min, difficulty = excluded.difficulty`,
        g.id, g.id, g.ageMin, Math.ceil(g.ageMin / 2),
      );
    await tx.run(`DELETE FROM settings WHERE child_id IS NULL AND setting_key = 'catalogue'`);
    await tx.run(`INSERT INTO settings (child_id, setting_key, setting_value) VALUES (NULL, 'catalogue', ?)`, String(CATALOGUE_VERSION));
  });
}
