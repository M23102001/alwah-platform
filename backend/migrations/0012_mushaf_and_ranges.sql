-- Migration 0012: Store per-slot error counts (hifz/tashkeel/tajweed) and flexible range labels for Madi 2 & Madi 3
ALTER TABLE daily_recitations ADD COLUMN errors_json TEXT;
ALTER TABLE daily_recitations ADD COLUMN madi2_range_label TEXT;
ALTER TABLE daily_recitations ADD COLUMN madi3_range_label TEXT;
ALTER TABLE daily_recitations ADD COLUMN next_madi2_range_label TEXT;
ALTER TABLE daily_recitations ADD COLUMN next_madi3_range_label TEXT;
