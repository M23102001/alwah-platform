-- Migration 0004: Student attendance mode (online/offline) and fee settings (paid/exempt + amount)
ALTER TABLE students ADD COLUMN attendance_mode TEXT NOT NULL DEFAULT 'offline' CHECK (attendance_mode IN ('online', 'offline'));
ALTER TABLE students ADD COLUMN fee_type TEXT NOT NULL DEFAULT 'paid' CHECK (fee_type IN ('paid', 'exempt'));
ALTER TABLE students ADD COLUMN monthly_fee REAL NOT NULL DEFAULT 50 CHECK (monthly_fee >= 0);
