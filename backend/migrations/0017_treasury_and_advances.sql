-- Treasury delegation, student tuition/revision payments, and staff advances
ALTER TABLE users ADD COLUMN can_collect_fees INTEGER NOT NULL DEFAULT 0;
ALTER TABLE finances ADD COLUMN collected_by INTEGER REFERENCES users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS student_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  fee_kind TEXT NOT NULL DEFAULT 'monthly' CHECK (fee_kind IN ('monthly', 'revision', 'other')),
  amount REAL NOT NULL CHECK (amount >= 0),
  collected_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  notes TEXT DEFAULT '',
  paid_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d', 'now')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_student_payments_month ON student_payments(month, student_id);
CREATE INDEX IF NOT EXISTS idx_student_payments_collector ON student_payments(collected_by, month);

CREATE TABLE IF NOT EXISTS staff_advances (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount REAL NOT NULL CHECK (amount > 0),
  month TEXT NOT NULL,
  reason TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'deducted', 'repaid')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_staff_advances_month ON staff_advances(month, user_id);
