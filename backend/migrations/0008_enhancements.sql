-- Migration 0008: Student registration details, placement exam, next_assignment, external book URLs, WhatsApp log
ALTER TABLE students ADD COLUMN age INTEGER;
ALTER TABLE students ADD COLUMN education_stage TEXT;
ALTER TABLE students ADD COLUMN education_type TEXT CHECK (education_type IN ('azhar', 'general') OR education_type IS NULL);
ALTER TABLE students ADD COLUMN country TEXT DEFAULT 'مصر';
ALTER TABLE students ADD COLUMN governorate TEXT;
ALTER TABLE students ADD COLUMN village TEXT;
ALTER TABLE students ADD COLUMN placement_score REAL;
ALTER TABLE students ADD COLUMN placement_surah INTEGER;
ALTER TABLE students ADD COLUMN placement_completed INTEGER NOT NULL DEFAULT 0;

ALTER TABLE daily_recitations ADD COLUMN next_assignment TEXT;

ALTER TABLE books ADD COLUMN external_url TEXT;

CREATE TABLE IF NOT EXISTS whatsapp_notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recipient_phone TEXT NOT NULL,
  message TEXT NOT NULL,
  kind TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  provider TEXT,
  error_message TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
