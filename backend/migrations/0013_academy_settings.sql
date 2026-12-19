-- Migration 0013: Configurable academy grading weights and thresholds
CREATE TABLE IF NOT EXISTS academy_settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

INSERT OR IGNORE INTO academy_settings (key, value_json)
VALUES (
  'grading_rules',
  '{"hifz_weight":1,"tajweed_weight":0.5,"tashkeel_weight":0.25,"min_excellent":90,"min_very_good":80,"min_good":70,"min_acceptable":55}'
);
