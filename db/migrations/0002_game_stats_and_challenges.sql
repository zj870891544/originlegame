-- Game telemetry buckets, daily grid rarity picks, and user-created challenges.
-- Timestamps are ISO-8601 UTC strings; `game_date` is a YYYY-MM-DD calendar date
-- in America/New_York.

CREATE TABLE daily_score_buckets (
  mode        TEXT NOT NULL CHECK (mode IN ('daily', 'border-hop', 'grid', 'food', 'language', 'silhouette')),
  game_date   TEXT NOT NULL CHECK (game_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  bucket      INTEGER NOT NULL CHECK (bucket BETWEEN 0 AND 10000),
  solved_clue INTEGER NOT NULL DEFAULT 0 CHECK (solved_clue BETWEEN 0 AND 8),
  plays       INTEGER NOT NULL DEFAULT 0 CHECK (plays >= 0),
  updated_at  TEXT NOT NULL,
  PRIMARY KEY (mode, game_date, bucket, solved_clue)
);

CREATE TABLE grid_cell_picks (
  game_date    TEXT NOT NULL CHECK (game_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  cell_index   INTEGER NOT NULL CHECK (cell_index BETWEEN 0 AND 8),
  country_code TEXT NOT NULL CHECK (length(country_code) = 2),
  picks        INTEGER NOT NULL DEFAULT 0 CHECK (picks >= 0),
  PRIMARY KEY (game_date, cell_index, country_code)
);

CREATE TABLE ugc_challenges (
  id           TEXT PRIMARY KEY,
  country_code TEXT NOT NULL CHECK (length(country_code) = 2),
  creator_name TEXT NOT NULL,
  clues_json   TEXT NOT NULL,
  plays        INTEGER NOT NULL DEFAULT 0 CHECK (plays >= 0),
  solves       INTEGER NOT NULL DEFAULT 0 CHECK (solves >= 0),
  total_score  INTEGER NOT NULL DEFAULT 0 CHECK (total_score >= 0),
  created_at   TEXT NOT NULL
);

CREATE INDEX idx_ugc_challenges_created ON ugc_challenges (created_at);
