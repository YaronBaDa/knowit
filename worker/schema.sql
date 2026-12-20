-- KNOWIT accounts — Cloudflare D1 (SQLite)
--   npx wrangler d1 create knowit-users      -> put database_id into wrangler.toml
--   npx wrangler d1 execute knowit-users --remote --file=worker/schema.sql
--
-- What is stored: an email address, a snapshot of the same JSON the backup code carries,
-- and hashed bearer tokens. No passwords, no IPs, no answer history, no names.

CREATE TABLE IF NOT EXISTS users (
  id          TEXT PRIMARY KEY,          -- uuid
  email       TEXT NOT NULL UNIQUE,      -- lowercased
  created_at  INTEGER NOT NULL,
  last_seen   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS login_tokens (
  token_hash  TEXT PRIMARY KEY,          -- sha256 of the emailed token
  email       TEXT NOT NULL,
  expires_at  INTEGER NOT NULL,
  used_at     INTEGER
);
CREATE INDEX IF NOT EXISTS idx_login_tokens_email ON login_tokens (email);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT PRIMARY KEY,          -- sha256 of the bearer token
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);

CREATE TABLE IF NOT EXISTS snapshots (
  user_id     TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  payload     TEXT NOT NULL,             -- backup-payload JSON, v1
  updated_at  INTEGER NOT NULL
);
