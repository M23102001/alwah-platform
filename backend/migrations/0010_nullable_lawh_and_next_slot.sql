-- Migration 0010: Allow per-slot saving in daily_recitations + structured next assignment (next_surah, next_from, next_to)
PRAGMA foreign_keys = OFF;

CREATE TABLE IF NOT EXISTS daily_recitations_v3 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  date TEXT NOT NULL,
  lawh_surah INTEGER,
  lawh_from INTEGER,
  lawh_to INTEGER,
  lawh_grade TEXT CHECK (lawh_grade IN ('امتياز', 'جيد جداً', 'جيد', 'مقبول', 'ضعيف (إعادة)') OR lawh_grade IS NULL),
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
  next_surah INTEGER,
  next_from INTEGER,
  next_to INTEGER,
  next_assignment TEXT,
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

INSERT INTO daily_recitations_v3 (
  id, student_id, teacher_id, date,
  lawh_surah, lawh_from, lawh_to, lawh_grade,
  madi1_surah, madi1_from, madi1_to, madi1_grade,
  madi2_surah, madi2_from, madi2_to, madi2_grade,
  madi3_surah, madi3_from, madi3_to, madi3_grade,
  next_assignment, notes, created_at
)
SELECT
  id, student_id, teacher_id, date,
  lawh_surah, lawh_from, lawh_to, lawh_grade,
  madi1_surah, madi1_from, madi1_to, madi1_grade,
  madi2_surah, madi2_from, madi2_to, madi2_grade,
  madi3_surah, madi3_from, madi3_to, madi3_grade,
  next_assignment, notes, created_at
FROM daily_recitations;

DROP TABLE daily_recitations;
ALTER TABLE daily_recitations_v3 RENAME TO daily_recitations;

CREATE INDEX IF NOT EXISTS idx_recitations_student_date ON daily_recitations(student_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_recitations_teacher_id ON daily_recitations(teacher_id);
CREATE INDEX IF NOT EXISTS idx_recitations_date ON daily_recitations(date);

PRAGMA foreign_keys = ON;
