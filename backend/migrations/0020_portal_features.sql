-- Portal features: Timezones, Profile completion fields, Reschedule & Payment-linked sessions, Teacher Availability, Inbox Messages

ALTER TABLE users ADD COLUMN timezone TEXT DEFAULT 'Africa/Cairo';
ALTER TABLE users ADD COLUMN date_of_birth TEXT;
ALTER TABLE users ADD COLUMN gender TEXT;

ALTER TABLE online_sessions ADD COLUMN student_id INTEGER REFERENCES students(id) ON DELETE SET NULL;
ALTER TABLE online_sessions ADD COLUMN duration_minutes INTEGER NOT NULL DEFAULT 30;
ALTER TABLE online_sessions ADD COLUMN session_status TEXT NOT NULL DEFAULT 'scheduled';
ALTER TABLE online_sessions ADD COLUMN reschedule_status TEXT;
ALTER TABLE online_sessions ADD COLUMN reschedule_note TEXT;

CREATE TABLE IF NOT EXISTS teacher_availability (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day_of_week TEXT NOT NULL,
  from_time TEXT NOT NULL,
  to_time TEXT NOT NULL,
  branch TEXT NOT NULL DEFAULT 'المنشأة الجديدة',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS portal_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_teacher_availability_teacher ON teacher_availability(teacher_id);
CREATE INDEX IF NOT EXISTS idx_portal_messages_pair ON portal_messages(sender_id, recipient_id, created_at);
CREATE INDEX IF NOT EXISTS idx_portal_messages_recipient ON portal_messages(recipient_id, is_read);
