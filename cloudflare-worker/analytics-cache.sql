-- Precompute global analytics outside the request path. Each worker request
-- reads one compact analytics_cache row instead of scanning the source tables.

CREATE TABLE IF NOT EXISTS analytics_cache (
  endpoint TEXT PRIMARY KEY,
  payload TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

DELETE FROM analytics_cache;

INSERT INTO analytics_cache (endpoint, payload)
SELECT 'genres', json_group_array(json(row))
FROM (
  SELECT json_object(
    'genre', genre_primary,
    'count', COUNT(*)
  ) AS row
  FROM game_analytics
  WHERE genre_primary IS NOT NULL AND genre_primary <> ''
  GROUP BY genre_primary
  ORDER BY COUNT(*) DESC
  LIMIT 10
);

INSERT INTO analytics_cache (endpoint, payload)
SELECT 'review-distribution', json_group_array(json(row))
FROM (
  SELECT json_object(
    'bucket', bucket,
    'count', COUNT(*)
  ) AS row
  FROM (
    SELECT CAST(FLOOR(CAST(NULLIF(overall_review__, '') AS REAL) / 5) * 5 AS INTEGER) AS bucket
    FROM steam_games
    WHERE overall_review__ IS NOT NULL AND overall_review__ <> ''
  )
  GROUP BY bucket
  ORDER BY bucket
);

INSERT INTO analytics_cache (endpoint, payload)
SELECT 'price-distribution', json_group_array(json(row))
FROM (
  WITH priced_games AS (
    SELECT
      CAST(NULLIF(price_final, '') AS REAL) AS price,
      CASE
        WHEN CAST(NULLIF(price_final, '') AS REAL) = 0 THEN 'Free'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 1 THEN 'Under $1'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 2 THEN '$1'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 3 THEN '$2'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 4 THEN '$3'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 5 THEN '$4'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 6 THEN '$5'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 7 THEN '$6'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 8 THEN '$7'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 9 THEN '$8'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 10 THEN '$9'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 11 THEN '$10'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 12 THEN '$11'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 13 THEN '$12'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 14 THEN '$13'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 15 THEN '$14'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 16 THEN '$15'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 17 THEN '$16'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 18 THEN '$17'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 19 THEN '$18'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 20 THEN '$19'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 30 THEN '$20-$29'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 40 THEN '$30-$39'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 50 THEN '$40-$49'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 60 THEN '$50-$59'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 70 THEN '$60-$69'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 80 THEN '$70-$79'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 90 THEN '$80-$89'
        WHEN CAST(NULLIF(price_final, '') AS REAL) < 100 THEN '$90-$99'
        ELSE '$100+'
      END AS bucket
    FROM game_analytics
    WHERE price_final IS NOT NULL AND price_final <> ''
  )
  SELECT json_object('bucket', bucket, 'count', COUNT(*)) AS row
  FROM priced_games
  GROUP BY bucket
  ORDER BY MIN(price)
);

INSERT INTO analytics_cache (endpoint, payload)
SELECT 'publisher-tiers', json_group_array(json(row))
FROM (
  SELECT json_object(
    'tier', publisher_tier,
    'game_count', COUNT(*),
    'avg_positive_pct', ROUND(AVG(
      CASE
        WHEN (CAST(NULLIF(positive_reviews, '') AS REAL)
            + CAST(NULLIF(negative_reviews, '') AS REAL)) > 0
        THEN CAST(NULLIF(positive_reviews, '') AS REAL)
           / (CAST(NULLIF(positive_reviews, '') AS REAL)
            + CAST(NULLIF(negative_reviews, '') AS REAL)) * 100
      END
    ), 1),
    'avg_owners', ROUND(AVG(CAST(NULLIF(owners_midpoint, '') AS REAL)))
  ) AS row
  FROM game_analytics
  WHERE publisher_tier IS NOT NULL AND publisher_tier <> ''
  GROUP BY publisher_tier
  ORDER BY CASE publisher_tier
    WHEN 'Indie' THEN 1
    WHEN 'AA' THEN 2
    WHEN 'AAA' THEN 3
    ELSE 4
  END
);

INSERT INTO analytics_cache (endpoint, payload)
SELECT 'top-owned', json_group_array(json(row))
FROM (
  SELECT json_object(
    'appid', appid,
    'name', name,
    'owners_midpoint', CAST(NULLIF(owners_midpoint, '') AS INTEGER),
    'genre_primary', genre_primary,
    'positive_reviews', CAST(NULLIF(positive_reviews, '') AS INTEGER),
    'negative_reviews', CAST(NULLIF(negative_reviews, '') AS INTEGER)
  ) AS row
  FROM game_analytics
  WHERE owners_midpoint IS NOT NULL
    AND owners_midpoint <> '0'
    AND owners_midpoint <> ''
  ORDER BY CAST(NULLIF(owners_midpoint, '') AS INTEGER) DESC
  LIMIT 10
);

INSERT INTO analytics_cache (endpoint, payload)
SELECT 'releases-by-year', json_group_array(json(row))
FROM (
  SELECT json_object(
    'year', SUBSTR(release_date, 1, 4),
    'count', COUNT(*)
  ) AS row
  FROM game_analytics
  WHERE release_date IS NOT NULL
    AND release_date <> ''
    AND CAST(SUBSTR(release_date, 1, 4) AS INTEGER) BETWEEN 2000 AND 2025
  GROUP BY SUBSTR(release_date, 1, 4)
  ORDER BY SUBSTR(release_date, 1, 4)
);

INSERT INTO analytics_cache (endpoint, payload)
SELECT 'peak-ccu', json_group_array(json(row))
FROM (
  SELECT json_object(
    'appid', appid,
    'name', name,
    'peak_ccu', CAST(NULLIF(peak_ccu, '') AS INTEGER),
    'genre_primary', genre_primary
  ) AS row
  FROM game_analytics
  WHERE peak_ccu IS NOT NULL AND peak_ccu <> '0' AND peak_ccu <> ''
  ORDER BY CAST(NULLIF(peak_ccu, '') AS INTEGER) DESC
  LIMIT 10
);

INSERT INTO analytics_cache (endpoint, payload)
SELECT 'game-features', json_object(
  'free_games', SUM(CASE WHEN LOWER(is_free) = 'true' THEN 1 ELSE 0 END),
  'early_access_games', SUM(CASE WHEN LOWER(is_early_access) = 'true' THEN 1 ELSE 0 END),
  'controller_support_games', SUM(CASE WHEN LOWER(controller_support) = 'true' THEN 1 ELSE 0 END),
  'has_achievements', SUM(CASE WHEN CAST(NULLIF(achievement_count, '') AS INTEGER) > 0 THEN 1 ELSE 0 END),
  'has_dlc', SUM(CASE WHEN CAST(NULLIF(dlc_count, '') AS INTEGER) > 0 THEN 1 ELSE 0 END),
  'multilingual', SUM(CASE WHEN CAST(NULLIF(languages_count, '') AS INTEGER) >= 10 THEN 1 ELSE 0 END),
  'age_restricted', SUM(CASE WHEN CAST(NULLIF(required_age, '') AS INTEGER) > 0 THEN 1 ELSE 0 END),
  'total_games', COUNT(*)
)
FROM game_analytics;
