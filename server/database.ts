import { DatabaseSync } from 'node:sqlite'

export interface SessionRow {
  id: string; user_id: string; username: string; display_name: string; provider: 'guest' | 'ilab'
  access_token: string | null; original_token: string | null; token_expires_at: number | null
  expires_at: number; created_at: number
}

export interface ExperimentRow {
  id: string; user_id: string; state_json: string; created_at: number; updated_at: number
  revision: number
  submission_status: 'draft' | 'sending' | 'uncertain' | 'failed' | 'submitted'
  receipt_id: string | null; submission_error: string | null; payload_json: string | null
}

export function openDatabase(path: string, recoverPending = false): DatabaseSync {
  const db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL;')
  const version = db.prepare('PRAGMA user_version').get() as { user_version: number }
  if (version.user_version > 1) { db.close(); throw new Error('数据库版本高于当前后端，请勿降级运行') }
  if (version.user_version === 0) db.exec(`
    BEGIN IMMEDIATE;
    CREATE TABLE users (
      id TEXT PRIMARY KEY, username TEXT NOT NULL, display_name TEXT NOT NULL,
      provider TEXT NOT NULL CHECK(provider IN ('guest','ilab')), created_at INTEGER NOT NULL,
      UNIQUE(provider, username)
    ) STRICT;
    CREATE TABLE sessions (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
      access_token TEXT, original_token TEXT, token_expires_at INTEGER,
      expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX sessions_expiry ON sessions(expires_at);
    CREATE TABLE experiments (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), state_json TEXT NOT NULL,
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
      revision INTEGER NOT NULL DEFAULT 0,
      submission_status TEXT NOT NULL DEFAULT 'draft' CHECK(submission_status IN ('draft','sending','uncertain','failed','submitted')),
      receipt_id TEXT, submission_error TEXT, payload_json TEXT
    ) STRICT;
    CREATE INDEX experiments_user ON experiments(user_id, updated_at DESC);
    CREATE TABLE operations (
      id TEXT NOT NULL, experiment_id TEXT NOT NULL REFERENCES experiments(id),
      stage TEXT NOT NULL, kind TEXT NOT NULL, started_at INTEGER NOT NULL, ended_at INTEGER NOT NULL,
      detail_json TEXT NOT NULL, PRIMARY KEY(experiment_id,id)
    ) STRICT;
    CREATE TABLE submissions (
      id INTEGER PRIMARY KEY, experiment_id TEXT NOT NULL REFERENCES experiments(id),
      kind TEXT NOT NULL, status TEXT NOT NULL, response_json TEXT, created_at INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE reports (
      experiment_id TEXT PRIMARY KEY REFERENCES experiments(id), filename TEXT NOT NULL,
      content BLOB NOT NULL, uploaded INTEGER NOT NULL DEFAULT 0, receipt_id TEXT
    ) STRICT;
    PRAGMA user_version=1;
    COMMIT;
  `)
  // A process may have stopped after sending a request but before receiving its receipt.
  if (recoverPending) db.exec("UPDATE experiments SET submission_status='uncertain' WHERE submission_status='sending'")
  return db
}

export function transaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try { const result = work(); db.exec('COMMIT'); return result }
  catch (error) { db.exec('ROLLBACK'); throw error }
}
