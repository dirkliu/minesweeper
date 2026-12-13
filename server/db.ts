import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export type AppDatabase = DatabaseSync

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT NOT NULL,
  username_key  TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS game_records (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_game_id TEXT NOT NULL,
  difficulty     TEXT NOT NULL CHECK (difficulty IN ('beginner','intermediate','expert','custom')),
  seconds        INTEGER NOT NULL CHECK (seconds BETWEEN 0 AND 999),
  config_json    TEXT,
  completed_at   TEXT NOT NULL,
  created_at     TEXT NOT NULL,
  UNIQUE (user_id, client_game_id)
);

CREATE INDEX IF NOT EXISTS idx_records_user_history
  ON game_records(user_id, difficulty, seconds, completed_at);
CREATE INDEX IF NOT EXISTS idx_records_leaderboard
  ON game_records(difficulty, seconds, completed_at);
CREATE INDEX IF NOT EXISTS idx_sessions_expiry
  ON sessions(expires_at);
`

export function openDatabase(databasePath: string): AppDatabase {
  if (databasePath !== ':memory:') {
    mkdirSync(dirname(resolve(databasePath)), { recursive: true })
  }

  const db = new DatabaseSync(databasePath)
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec('PRAGMA foreign_keys = ON;')
  db.exec('PRAGMA busy_timeout = 5000;')
  db.exec(SCHEMA)
  db.exec('PRAGMA user_version = 1;')
  return db
}

export function transaction<T>(db: AppDatabase, work: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}
