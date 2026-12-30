CREATE TABLE IF NOT EXISTS market_item_prices (
  appid TEXT NOT NULL,
  market_hash_name TEXT NOT NULL,
  lowest_price TEXT,
  median_price TEXT,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (appid, market_hash_name)
);

DROP TABLE IF EXISTS analytics_cache;
DROP TABLE IF EXISTS game_analytics;
DROP TABLE IF EXISTS steam_games;
