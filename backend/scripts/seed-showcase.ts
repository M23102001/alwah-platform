import { hashPassword } from '../src/utils/crypto.ts';

const token = process.env.CLOUDFLARE_API_TOKEN;
const url = 'https://api.cloudflare.com/client/v4/accounts/b243488215458cc1c447b662cb4c5c2e/d1/database/e2eac67f-351b-4bf6-a76c-c0f138d183b9/query';

async function q(sql: string, params: unknown[] = []) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
  });
  if (!res.ok) throw new Error(await res.text());
}

const passHash = await hashPassword('123456');

const demoStudents = [
  { id: 10, name: 'يوسف أحمد محمد', code: 'ALW-1010', surah: 78, grade: 'امتياز', count: 14, exams: 3 },
  { id: 11, name: 'عمر خالد إبراهيم', code: 'ALW-1011', surah: 80, grade: 'امتياز', count: 12, exams: 2 },
  { id: 12, name: 'مريم محمود حسن', code: 'ALW-1012', surah: 82, grade: 'جيد جداً', count: 11, exams: 2 },
  { id: 13, name: 'سارة عبد الله علي', code: 'ALW-1013', surah: 85, grade: 'جيد جداً', count: 9, exams: 1 },
];

for (const st of demoStudents) {
  await q(
    'INSERT OR IGNORE INTO users (id, name, phone, password_hash, role, is_active) VALUES (?, ?, NULL, ?, ?, 1)',
    [st.id, st.name, passHash, 'student']
  );
  await q(
    `INSERT OR IGNORE INTO students (user_id, class_id, student_code, phone, parent_phone, current_surah, status, attendance_mode, fee_type, monthly_fee)
     VALUES (?, NULL, ?, '', '', ?, 'active', 'offline', 'paid', 50)`,
    [st.id, st.code, st.surah]
  );
  const stRes = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql: 'SELECT id FROM students WHERE user_id = ?', params: [st.id] }),
  });
  const stJson = (await stRes.json()) as { result: Array<{ results: Array<{ id: number }> }> };
  const studentId = stJson.result[0]!.results[0]!.id;

  for (let i = 0; i < st.count; i++) {
    const day = String(Math.min(18, i + 1)).padStart(2, '0');
    await q(
      `INSERT OR IGNORE INTO daily_recitations (student_id, teacher_id, date, lawh_surah, lawh_from, lawh_to, lawh_grade, madi1_surah, madi1_from, madi1_to, madi1_grade)
       VALUES (?, 1, ?, ?, 1, 10, ?, 112, 1, 4, 'امتياز')`,
      [studentId, `2026-12-${day}`, st.surah, st.grade]
    );
  }
  for (let e = 0; e < st.exams; e++) {
    await q(
      `INSERT OR IGNORE INTO surah_exams (student_id, teacher_id, surah_number, difficulty, questions_json, score, passed, created_at)
       VALUES (?, 1, ?, 'medium', '[]', 95, 1, '2026-12-15T12:00:00Z')`,
      [studentId, st.surah + e]
    );
  }
}

await q(
  `INSERT OR IGNORE INTO competitions (id, title, description, level, prize, deadline, is_active)
   VALUES (1, 'مسابقة حفظ جزء عمّ الكبرى', 'حفظ وإتقان جزء عمّ كاملاً بأحكام التجويد لطلاب الحضانة والكُتّاب', 'الحضانة والكُتّاب', 'شهادة تقدير + جائزة كبرى', '2026-12-30', 1)`
);
await q(
  `INSERT OR IGNORE INTO competitions (id, title, description, level, prize, deadline, is_active)
   VALUES (2, 'مسابقة المقرأة الأسبوعية', 'إتقان التلاوة والمخارج لطلاب الحلقات عن بُعد', 'المستوى المتوسط', 'تكريم في لوحة الشرف', '2026-12-28', 1)`
);

console.log('Demo showcase data seeded!');
