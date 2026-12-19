-- Migration 0005: Update daily_recitations grade constraint to support:
-- امتياز, جيد جداً, جيد, مقبول, ضعيف (إعادة)
PRAGMA foreign_keys = OFF;

CREATE TABLE IF NOT EXISTS daily_recitations_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  date TEXT NOT NULL,
  lawh_surah INTEGER NOT NULL,
  lawh_from INTEGER NOT NULL,
  lawh_to INTEGER NOT NULL,
  lawh_grade TEXT NOT NULL CHECK (lawh_grade IN ('امتياز', 'جيد جداً', 'جيد', 'مقبول', 'ضعيف (إعادة)')),
  madi1_surah INTEGER,
  madi1_from INTEGER,
  madi1_to INTEGER,
  madi1_grade TEXT CHECK (madi1_grade IN ('امتياز', 'جيد جداً', 'جيد', 'مقبول', 'ضعيف (إعادة)') OR madi1_grade IS NULL),
  madi2_surah INTEGER,
  madi2_from INTEGER,
  madi2_to INTEGER,
  madi2_grade TEXT CHECK (madi2_grade IN ('امتياز', 'جيد جداً', 'جيد', 'مقبول', 'ضعيف (إعادة)') OR madi2_grade IS NULL),
  madi3_surah INTEGER,
  madi3_from INTEGER,
  madi3_to INTEGER,
  madi3_grade TEXT CHECK (madi3_grade IN ('امتياز', 'جيد جداً', 'جيد', 'مقبول', 'ضعيف (إعادة)') OR madi3_grade IS NULL),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

INSERT INTO daily_recitations_new (
  id, student_id, teacher_id, date,
  lawh_surah, lawh_from, lawh_to, lawh_grade,
  madi1_surah, madi1_from, madi1_to, madi1_grade,
  madi2_surah, madi2_from, madi2_to, madi2_grade,
  madi3_surah, madi3_from, madi3_to, madi3_grade,
  notes, created_at
)
SELECT
  id, student_id, teacher_id, date,
  lawh_surah, lawh_from, lawh_to,
  CASE lawh_grade WHEN 'ممتاز' THEN 'امتياز' WHEN 'إعادة' THEN 'ضعيف (إعادة)' ELSE lawh_grade END,
  madi1_surah, madi1_from, madi1_to,
  CASE madi1_grade WHEN 'ممتاز' THEN 'امتياز' WHEN 'إعادة' THEN 'ضعيف (إعادة)' ELSE madi1_grade END,
  madi2_surah, madi2_from, madi2_to,
  CASE madi2_grade WHEN 'ممتاز' THEN 'امتياز' WHEN 'إعادة' THEN 'ضعيف (إعادة)' ELSE madi2_grade END,
  madi3_surah, madi3_from, madi3_to,
  CASE madi3_grade WHEN 'ممتاز' THEN 'امتياز' WHEN 'إعادة' THEN 'ضعيف (إعادة)' ELSE madi3_grade END,
  notes, created_at
FROM daily_recitations;

DROP TABLE daily_recitations;
ALTER TABLE daily_recitations_new RENAME TO daily_recitations;

CREATE INDEX IF NOT EXISTS idx_recitations_student_date ON daily_recitations(student_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_recitations_teacher_id ON daily_recitations(teacher_id);

PRAGMA foreign_keys = ON;
