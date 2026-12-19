-- Migration 0009: Performance indexes for high-concurrency / large student counts
CREATE INDEX IF NOT EXISTS idx_recitations_date ON daily_recitations(date);
CREATE INDEX IF NOT EXISTS idx_students_status ON students(status);
CREATE INDEX IF NOT EXISTS idx_exams_student_passed ON surah_exams(student_id, passed);
CREATE INDEX IF NOT EXISTS idx_users_active_role ON users(is_active, role);
CREATE INDEX IF NOT EXISTS idx_whatsapp_created ON whatsapp_notifications(created_at DESC);
