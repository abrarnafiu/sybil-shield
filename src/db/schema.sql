CREATE TABLE IF NOT EXISTS wallet_scores (
  address      TEXT PRIMARY KEY,
  score        INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
  label        TEXT NOT NULL CHECK (label IN ('human', 'suspicious', 'likely_bot')),
  breakdown    JSONB NOT NULL,
  confidence   REAL NOT NULL,
  analyzed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wallet_scores_score ON wallet_scores (score);
CREATE INDEX IF NOT EXISTS idx_wallet_scores_label ON wallet_scores (label);

CREATE TABLE IF NOT EXISTS api_keys (
  id          SERIAL PRIMARY KEY,
  key_hash    TEXT UNIQUE NOT NULL,
  owner       TEXT NOT NULL,
  tier        TEXT NOT NULL DEFAULT 'free' CHECK (tier IN ('free', 'pro', 'enterprise')),
  rate_limit  INTEGER NOT NULL DEFAULT 1000,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS score_requests (
  id          SERIAL PRIMARY KEY,
  api_key_id  INTEGER REFERENCES api_keys(id),
  address     TEXT NOT NULL,
  score       INTEGER,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_score_requests_api_key ON score_requests (api_key_id, requested_at);
