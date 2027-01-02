-- Targeted session invitations: a teacher can restrict a room to specific students.
-- Sessions without invitations stay open to the whole class.
CREATE TABLE IF NOT EXISTS session_invitations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL REFERENCES online_sessions(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (session_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_session_invitations_session ON session_invitations(session_id);
CREATE INDEX IF NOT EXISTS idx_session_invitations_student ON session_invitations(student_id);
