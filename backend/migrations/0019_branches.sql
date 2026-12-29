-- Add branch support: 'المنشأة الجديدة' and 'تاج العجم'
ALTER TABLE users ADD COLUMN branch TEXT NOT NULL DEFAULT 'المنشأة الجديدة';
ALTER TABLE students ADD COLUMN branch TEXT NOT NULL DEFAULT 'المنشأة الجديدة';
ALTER TABLE classes ADD COLUMN branch TEXT NOT NULL DEFAULT 'المنشأة الجديدة';
ALTER TABLE finances ADD COLUMN branch TEXT NOT NULL DEFAULT 'المنشأة الجديدة';
ALTER TABLE student_payments ADD COLUMN branch TEXT NOT NULL DEFAULT 'المنشأة الجديدة';
ALTER TABLE staff_salaries ADD COLUMN branch TEXT NOT NULL DEFAULT 'المنشأة الجديدة';
ALTER TABLE staff_advances ADD COLUMN branch TEXT NOT NULL DEFAULT 'المنشأة الجديدة';

CREATE INDEX IF NOT EXISTS idx_users_branch ON users(branch);
CREATE INDEX IF NOT EXISTS idx_students_branch ON students(branch);
CREATE INDEX IF NOT EXISTS idx_finances_branch ON finances(branch, date);
CREATE INDEX IF NOT EXISTS idx_payments_branch ON student_payments(branch, month);
