-- Alwah (أَلْوَاح) Quran Memorization Center - Initial D1 Schema
PRAGMA foreign_keys = ON;

-- 1. Users (admin, teacher, student)
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'teacher', 'student')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);

-- 2. Classes (الحلقات)
CREATE TABLE IF NOT EXISTS classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  schedule TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_classes_teacher_id ON classes(teacher_id);

-- 3. Students
CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
  student_code TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL,
  parent_phone TEXT NOT NULL,
  current_surah INTEGER NOT NULL DEFAULT 114,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'graduated')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_students_class_id ON students(class_id);
CREATE INDEX IF NOT EXISTS idx_students_code ON students(student_code);

-- 4. Quran Surahs (All 114 Surahs)
CREATE TABLE IF NOT EXISTS quran_surahs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number INTEGER NOT NULL UNIQUE CHECK (number BETWEEN 1 AND 114),
  name_ar TEXT NOT NULL,
  ayah_count INTEGER NOT NULL CHECK (ayah_count > 0),
  ayahs_json TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_quran_surahs_number ON quran_surahs(number);

-- 5. Daily Recitations (اللوح + 3 ماضي)
CREATE TABLE IF NOT EXISTS daily_recitations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  date TEXT NOT NULL,
  lawh_surah INTEGER NOT NULL,
  lawh_from INTEGER NOT NULL,
  lawh_to INTEGER NOT NULL,
  lawh_grade TEXT NOT NULL CHECK (lawh_grade IN ('ممتاز', 'جيد جداً', 'جيد', 'إعادة')),
  madi1_surah INTEGER,
  madi1_from INTEGER,
  madi1_to INTEGER,
  madi1_grade TEXT CHECK (madi1_grade IN ('ممتاز', 'جيد جداً', 'جيد', 'إعادة') OR madi1_grade IS NULL),
  madi2_surah INTEGER,
  madi2_from INTEGER,
  madi2_to INTEGER,
  madi2_grade TEXT CHECK (madi2_grade IN ('ممتاز', 'جيد جداً', 'جيد', 'إعادة') OR madi2_grade IS NULL),
  madi3_surah INTEGER,
  madi3_from INTEGER,
  madi3_to INTEGER,
  madi3_grade TEXT CHECK (madi3_grade IN ('ممتاز', 'جيد جداً', 'جيد', 'إعادة') OR madi3_grade IS NULL),
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_recitations_student_date ON daily_recitations(student_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_recitations_teacher_id ON daily_recitations(teacher_id);

-- 6. Surah Exams (اختبار السورة)
CREATE TABLE IF NOT EXISTS surah_exams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  surah_number INTEGER NOT NULL CHECK (surah_number BETWEEN 1 AND 114),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  questions_json TEXT NOT NULL,
  score REAL NOT NULL CHECK (score >= 0 AND score <= 100),
  passed INTEGER NOT NULL CHECK (passed IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_exams_student_id ON surah_exams(student_id);

-- 7. Finances (الإيرادات والمصروفات)
CREATE TABLE IF NOT EXISTS finances (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  category TEXT NOT NULL,
  amount REAL NOT NULL CHECK (amount > 0),
  description TEXT,
  date TEXT NOT NULL,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_finances_date_type ON finances(date DESC, type);

-- 8. Staff Salaries (رواتب المعلمين والموظفين)
CREATE TABLE IF NOT EXISTS staff_salaries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  base_salary REAL NOT NULL CHECK (base_salary >= 0),
  bonuses REAL NOT NULL DEFAULT 0 CHECK (bonuses >= 0),
  deductions REAL NOT NULL DEFAULT 0 CHECK (deductions >= 0),
  month TEXT NOT NULL, -- YYYY-MM
  paid_status TEXT NOT NULL DEFAULT 'pending' CHECK (paid_status IN ('pending', 'paid')),
  paid_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_salaries_month_user ON staff_salaries(month, user_id);

-- 9. Online Sessions (الحلقات والمقرأة أونلاين)
CREATE TABLE IF NOT EXISTS online_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  room_slug TEXT NOT NULL UNIQUE,
  scheduled_at TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('class', 'maqraa', 'lesson')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_active ON online_sessions(is_active, scheduled_at DESC);

-- 10. Certificates (لوحة الشرف والشهادات)
CREATE TABLE IF NOT EXISTS certificates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  image_r2_key TEXT NOT NULL,
  issued_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_certificates_student_id ON certificates(student_id);

-- 11. Books Library (المكتبة العلمية)
CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('تجويد', 'عقيدة', 'فقه', 'متون')),
  pdf_r2_key TEXT NOT NULL,
  uploaded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
CREATE INDEX IF NOT EXISTS idx_books_category ON books(category);
