-- Migration 0011: Add next_madi1, next_madi2, next_madi3 to daily_recitations for complete next-day assignment
ALTER TABLE daily_recitations ADD COLUMN next_madi1_surah INTEGER;
ALTER TABLE daily_recitations ADD COLUMN next_madi1_from INTEGER;
ALTER TABLE daily_recitations ADD COLUMN next_madi1_to INTEGER;
ALTER TABLE daily_recitations ADD COLUMN next_madi2_surah INTEGER;
ALTER TABLE daily_recitations ADD COLUMN next_madi2_from INTEGER;
ALTER TABLE daily_recitations ADD COLUMN next_madi2_to INTEGER;
ALTER TABLE daily_recitations ADD COLUMN next_madi3_surah INTEGER;
ALTER TABLE daily_recitations ADD COLUMN next_madi3_from INTEGER;
ALTER TABLE daily_recitations ADD COLUMN next_madi3_to INTEGER;
