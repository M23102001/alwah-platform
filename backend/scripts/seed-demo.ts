import { writeFileSync } from 'node:fs';
import { hashPassword } from '../src/utils/crypto.ts';

const [a, t, s] = await Promise.all([
  hashPassword('Admin@123456'),
  hashPassword('Teacher@123456'),
  hashPassword('Student@123456'),
]);

const sql = [
  `INSERT OR IGNORE INTO users (id, name, phone, password_hash, role, is_active) VALUES (1, 'المدير العام - أ. عبد الرحمن', '01000000001', '${a}', 'admin', 1);`,
  `INSERT OR IGNORE INTO users (id, name, phone, password_hash, role, is_active) VALUES (2, 'الشيخ محمد السبيعي', '01000000002', '${t}', 'teacher', 1);`,
  `INSERT OR IGNORE INTO users (id, name, phone, password_hash, role, is_active) VALUES (3, 'الطالب يوسف أحمد', '01000000003', '${s}', 'student', 1);`,
  `INSERT OR IGNORE INTO classes (id, name, teacher_id, schedule) VALUES (1, 'حلقة النور المكثفة', 2, 'السبت والاثنين والأربعاء - 4:30 عصراً');`,
  `INSERT OR IGNORE INTO students (id, user_id, class_id, student_code, phone, parent_phone, current_surah, status) VALUES (1, 3, 1, 'ALW-1001', '01000000003', '01099999999', 78, 'active');`,
  `INSERT OR IGNORE INTO daily_recitations (id, student_id, teacher_id, date, lawh_surah, lawh_from, lawh_to, lawh_grade, madi1_surah, madi1_from, madi1_to, madi1_grade, notes) VALUES (1, 1, 2, '2026-12-18', 78, 1, 20, 'ممتاز', 79, 1, 46, 'جيد جداً', 'أداء متميز وتجويد متقن');`,
  `INSERT OR IGNORE INTO online_sessions (id, title, teacher_id, room_slug, scheduled_at, type, is_active) VALUES (1, 'حلقة التسميع والمراجعة المسائية', 2, 'alwah-noor-evening', '2026-12-18T19:00:00Z', 'class', 1);`,
].join('\n');

writeFileSync('migrations/0002_seed_demo.sql', sql, 'utf8');
console.log('Generated migrations/0002_seed_demo.sql');
