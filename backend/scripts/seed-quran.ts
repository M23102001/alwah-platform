/**
 * Seed script for Alwah (أَلْوَاح):
 * Fetches all 114 Surahs (Uthmani text) from api.alquran.cloud and writes
 * `backend/migrations/0002_seed_data.sql` including demo Admin, Teacher, and Student accounts.
 *
 * Run with: npm run db:seed:generate
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { hashPassword } from '../src/utils/crypto.ts';

interface ApiAyah {
  numberInSurah: number;
  text: string;
}

interface ApiSurah {
  number: number;
  name: string;
  ayahs: ApiAyah[];
}

interface ApiResponse {
  code: number;
  status: string;
  data: {
    surahs: ApiSurah[];
  };
}

function escapeSql(value: string): string {
  return value.replace(/'/g, "''");
}

async function main() {
  console.log('Fetching 114 Surahs (quran-uthmani) from api.alquran.cloud...');
  const res = await fetch('https://api.alquran.cloud/v1/quran/quran-uthmani');
  if (!res.ok) {
    throw new Error(`Failed to fetch Quran data: HTTP ${res.status}`);
  }

  const payload = (await res.json()) as ApiResponse;
  const surahs = payload.data?.surahs ?? [];
  if (surahs.length !== 114) {
    throw new Error(`Expected 114 surahs, got ${surahs.length}`);
  }

  const lines: string[] = [
    '-- Auto-generated seed data for Alwah (أَلْوَاح)',
    'PRAGMA foreign_keys = ON;',
    '',
    '-- 1. Quran Surahs (114 Surahs)',
  ];

  for (const surah of surahs) {
    const cleanAyahs = surah.ayahs.map((a) => ({
      numberInSurah: a.numberInSurah,
      text: a.text.trim(),
    }));
    const ayahsJson = JSON.stringify(cleanAyahs);
    lines.push(
      `INSERT OR IGNORE INTO quran_surahs (number, name_ar, ayah_count, ayahs_json) VALUES (${surah.number}, '${escapeSql(surah.name)}', ${cleanAyahs.length}, '${escapeSql(ayahsJson)}');`
    );
  }

  console.log('Hashing demo account passwords using Web Crypto PBKDF2...');
  const [adminHash, teacherHash, studentHash] = await Promise.all([
    hashPassword('Admin@123456'),
    hashPassword('Teacher@123456'),
    hashPassword('Student@123456'),
  ]);

  lines.push('');
  lines.push('-- 2. Demo Users (Admin, Teacher, Student)');
  lines.push(
    `INSERT OR IGNORE INTO users (id, name, phone, password_hash, role, is_active) VALUES (1, 'المدير العام - أ. عبد الرحمن', '01000000001', '${escapeSql(adminHash)}', 'admin', 1);`
  );
  lines.push(
    `INSERT OR IGNORE INTO users (id, name, phone, password_hash, role, is_active) VALUES (2, 'الشيخ محمد السبيعي', '01000000002', '${escapeSql(teacherHash)}', 'teacher', 1);`
  );
  lines.push(
    `INSERT OR IGNORE INTO users (id, name, phone, password_hash, role, is_active) VALUES (3, 'الطالب يوسف أحمد', '01000000003', '${escapeSql(studentHash)}', 'student', 1);`
  );

  lines.push('');
  lines.push('-- 3. Demo Class & Student Profile');
  lines.push(
    `INSERT OR IGNORE INTO classes (id, name, teacher_id, schedule) VALUES (1, 'حلقة النور المكثفة', 2, 'السبت والاثنين والأربعاء - 4:30 عصراً');`
  );
  lines.push(
    `INSERT OR IGNORE INTO students (id, user_id, class_id, student_code, phone, parent_phone, current_surah, status) VALUES (1, 3, 1, 'ALW-1001', '01000000003', '01099999999', 78, 'active');`
  );

  lines.push('');
  lines.push('-- 4. Sample Daily Recitation & Online Session');
  lines.push(
    `INSERT OR IGNORE INTO daily_recitations (id, student_id, teacher_id, date, lawh_surah, lawh_from, lawh_to, lawh_grade, madi1_surah, madi1_from, madi1_to, madi1_grade, madi2_surah, madi2_from, madi2_to, madi2_grade, madi3_surah, madi3_from, madi3_to, madi3_grade, notes) VALUES (1, 1, 2, '2026-12-18', 78, 1, 20, 'ممتاز', 79, 1, 46, 'جيد جداً', 80, 1, 42, 'ممتاز', 81, 1, 29, 'ممتاز', 'أداء متميز وتجويد متقن');`
  );
  lines.push(
    `INSERT OR IGNORE INTO online_sessions (id, title, teacher_id, room_slug, scheduled_at, type, is_active) VALUES (1, 'حلقة التسميع والمراجعة المسائية', 2, 'alwah-noor-evening', '2026-12-18T19:00:00Z', 'class', 1);`
  );

  const outPath = resolve(process.cwd(), 'migrations', '0002_seed_data.sql');
  writeFileSync(outPath, lines.join('\n'), 'utf8');
  console.log(`Seed SQL written to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
