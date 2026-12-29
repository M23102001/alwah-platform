-- Migration 0013: Add range_label columns for lawh and madi1 (today & next)
ALTER TABLE daily_recitations ADD COLUMN lawh_range_label TEXT;
ALTER TABLE daily_recitations ADD COLUMN madi1_range_label TEXT;
ALTER TABLE daily_recitations ADD COLUMN next_lawh_range_label TEXT;
ALTER TABLE daily_recitations ADD COLUMN next_madi1_range_label TEXT;
