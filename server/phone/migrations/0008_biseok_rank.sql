-- [biseok] 비석치기 가게(정자 광장) 전광판 랭킹. 일간 best(플레이어별) + 판 기록. 보상 없음.
-- 원격 적용은 도훈님이 직접: cd server/phone && npx wrangler d1 migrations apply bumpinto-accounts --remote
-- 로컬: cd server/phone && npx wrangler d1 migrations apply bumpinto-accounts --local

CREATE TABLE IF NOT EXISTS biseok_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_key TEXT NOT NULL,
  account_id TEXT,
  guest INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL,
  day_key TEXT NOT NULL,
  score INTEGER NOT NULL,
  level INTEGER NOT NULL,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS biseok_runs_player_day ON biseok_runs (player_key, day_key);

CREATE TABLE IF NOT EXISTS biseok_best (
  player_key TEXT NOT NULL,
  account_id TEXT,
  guest INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL,
  day_key TEXT NOT NULL,
  score INTEGER NOT NULL,
  level INTEGER NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (player_key, day_key)
);
CREATE INDEX IF NOT EXISTS biseok_best_day ON biseok_best (day_key, score DESC);
