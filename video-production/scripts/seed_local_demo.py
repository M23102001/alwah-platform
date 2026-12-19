import base64
import json
import os
import subprocess
import urllib.request

SQL_PATH = r"C:\Users\Sibai\.gemini\antigravity\scratch\alwah-platform\video-production\temp\seed_local.sql"
BACKEND_DIR = r"C:\Users\Sibai\.gemini\antigravity\scratch\alwah-platform\backend"

# Minimal valid 1-page PDF containing Alwah Tajweed Guide header
MINIMAL_PDF = b"""%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length 145 >>
stream
BT
/F1 24 Tf
72 700 Td
(Alwah Center - Tajweed & Quran Guide) Tj
0 -40 Td
/F1 14 Tf
(Al-Jam'iyyah Al-Shar'iyyah Quran Memorization Center) Tj
ET
endstream
endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000438 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
508
%%EOF"""

pdf_b64 = base64.b64encode(MINIMAL_PDF).decode("ascii")

# Render a crisp Certificate PNG via ffmpeg or SVG->PNG? We can generate a 1200x850 PNG via ffmpeg color+drawbox/text, or fetch/create a clean PNG!
cert_png_path = r"C:\Users\Sibai\.gemini\antigravity\scratch\alwah-platform\video-production\temp\demo_cert.png"
subprocess.run([
    "ffmpeg", "-y", "-f", "lavfi", "-i", "color=c=#064E3B:s=1200x850:d=1",
    "-vf", "drawbox=x=30:y=30:w=1140:h=790:color=#F59E0B:t=8,drawbox=x=55:y=55:w=1090:h=740:color=#ECFDF5:t=fill",
    "-frames:v", "1", cert_png_path
], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

with open(cert_png_path, "rb") as f:
    cert_b64 = base64.b64encode(f.read()).decode("ascii")

# Fetch surah metadata (114 surahs) for local dropdowns/names
with urllib.request.urlopen("https://api.alquran.cloud/v1/surah") as resp:
    surahs_data = json.loads(resp.read().decode("utf-8"))["data"]

lines = [
    "PRAGMA foreign_keys = OFF;",
]

for s in surahs_data:
    name_esc = s["name"].replace("'", "''")
    ayahs_json = json.dumps([{"numberInSurah": 1, "text": "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ"}], ensure_ascii=False).replace("'", "''")
    lines.append(
        f"INSERT OR IGNORE INTO quran_surahs (number, name_ar, ayah_count, ayahs_json) VALUES ({s['number']}, '{name_esc}', {s['numberOfAyahs']}, '{ayahs_json}');"
    )

# Demo recitations & exams using existing student_id (or insert demo student if missing)
lines.extend([
    "INSERT OR IGNORE INTO users (id, name, phone, password_hash, role, is_active) VALUES (2, 'الشيخ محمد السبيعي', '01000000002', 'pbkdf2$100000$aaaaaaaaaaaaaaaaaaaaaa$aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'teacher', 1);",
    "INSERT OR IGNORE INTO users (id, name, phone, password_hash, role, is_active) VALUES (3, 'الطالب يوسف أحمد', '01000000003', 'pbkdf2$100000$aaaaaaaaaaaaaaaaaaaaaa$aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'student', 1);",
    "INSERT OR IGNORE INTO classes (id, name, teacher_id, schedule) VALUES (1, 'حلقة النور المكثفة', 2, 'من السبت إلى الأربعاء - 10 ص إلى 4 م');",
    "INSERT OR IGNORE INTO students (id, user_id, class_id, student_code, phone, parent_phone, current_surah, status) VALUES (1, 3, 1, 'ALW-1001', '01000000003', '01099999999', 78, 'active');",
    "DELETE FROM daily_recitations WHERE student_id = 1;",
    "INSERT INTO daily_recitations (student_id, teacher_id, date, lawh_surah, lawh_from, lawh_to, lawh_grade, madi1_surah, madi1_from, madi1_to, madi1_grade, madi2_surah, madi2_from, madi2_to, madi2_grade, notes) VALUES (1, 2, '2026-12-18', 78, 1, 40, 'امتياز', 79, 1, 46, 'امتياز', 80, 1, 42, 'جيد جداً', 'حفظ متقن وتجويد منضبط');",
    "INSERT INTO daily_recitations (student_id, teacher_id, date, lawh_surah, lawh_from, lawh_to, lawh_grade, madi1_surah, madi1_from, madi1_to, madi1_grade, notes) VALUES (1, 2, '2026-12-17', 79, 1, 46, 'امتياز', 80, 1, 42, 'امتياز', 'إتقان ممتاز لمخارج الحروف');",
    "INSERT INTO daily_recitations (student_id, teacher_id, date, lawh_surah, lawh_from, lawh_to, lawh_grade, madi1_surah, madi1_from, madi1_to, madi1_grade, notes) VALUES (1, 2, '2026-12-16', 80, 1, 42, 'جيد جداً', 81, 1, 29, 'امتياز', 'مراجعة طيبة ومستمرة');",

    "DELETE FROM surah_exams WHERE student_id = 1;",
    "INSERT INTO surah_exams (student_id, teacher_id, surah_number, difficulty, questions_json, score, passed, created_at) VALUES (1, 2, 78, 'medium', '[]', 96, 1, '2026-12-18T14:00:00Z');",
    "INSERT INTO surah_exams (student_id, teacher_id, surah_number, difficulty, questions_json, score, passed, created_at) VALUES (1, 2, 79, 'medium', '[]', 92, 1, '2026-12-15T14:00:00Z');",
    "INSERT INTO surah_exams (student_id, teacher_id, surah_number, difficulty, questions_json, score, passed, created_at) VALUES (1, 2, 80, 'hard', '[]', 98, 1, '2026-12-12T14:00:00Z');",

    "INSERT OR IGNORE INTO competitions (id, title, description, level, prize, deadline, is_active) VALUES (1, 'مسابقة حفظ جزء عمّ الكبرى', 'حفظ وإتقان جزء عمّ كاملاً بأحكام التجويد لطلاب الحضانة والكُتّاب', 'الحضانة والكُتّاب', 'شهادة تقدير + جائزة كبرى', '2026-12-30', 1);",
    "INSERT OR IGNORE INTO competitions (id, title, description, level, prize, deadline, is_active) VALUES (2, 'مسابقة التلاوة والإتقان', 'إتقان التلاوة ومخارج الحروف لطلاب الحلقات عن بُعد', 'المستوى المتوسط', 'تكريم في لوحة الشرف', '2026-12-28', 1);",

    f"INSERT OR REPLACE INTO media_blobs (key, content_type, data_base64) VALUES ('certificates/demo-1.png', 'image/png', '{cert_b64}');",
    "INSERT OR IGNORE INTO certificates (id, student_id, title, image_r2_key) VALUES (1, 1, 'شهادة إتمام جزء عمّ بتقدير امتياز', 'certificates/demo-1.png');",

    f"INSERT OR REPLACE INTO media_blobs (key, content_type, data_base64) VALUES ('books/tajweed-guide.pdf', 'application/pdf', '{pdf_b64}');",
    "INSERT OR IGNORE INTO books (id, title, category, pdf_r2_key) VALUES (1, 'متن تحفة الأطفال في علم التجويد', 'تجويد', 'books/tajweed-guide.pdf');",
    "INSERT OR IGNORE INTO books (id, title, category, pdf_r2_key) VALUES (2, 'الأربعون النووية في الأحاديث الصحيحة', 'متون', 'books/tajweed-guide.pdf');",
    "INSERT OR IGNORE INTO books (id, title, category, pdf_r2_key) VALUES (3, 'العقيدة الميسرة للناشئة', 'عقيدة', 'books/tajweed-guide.pdf');",
    "INSERT OR IGNORE INTO books (id, title, category, pdf_r2_key) VALUES (4, 'فقه العبادات الميسر', 'فقه', 'books/tajweed-guide.pdf');",
])

with open(SQL_PATH, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))

subprocess.run(
    ["npx.cmd", "wrangler", "d1", "execute", "alwah-db", "--local", f"--file={SQL_PATH}"],
    cwd=BACKEND_DIR,
    check=True,
)
print("Local D1 seeded with rich Student Portal demo data!")
