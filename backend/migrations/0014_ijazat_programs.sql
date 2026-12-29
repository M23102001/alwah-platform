-- Ijazat & Scientific Programs section
CREATE TABLE IF NOT EXISTS scientific_programs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('quran_ijazah', 'tajweed_course', 'hadith_ijazah')),
  description TEXT NOT NULL DEFAULT '',
  target_audience TEXT NOT NULL DEFAULT '',
  age_group TEXT NOT NULL DEFAULT '',
  conditions TEXT NOT NULL DEFAULT '',
  duration TEXT NOT NULL DEFAULT '',
  fees TEXT NOT NULL DEFAULT '',
  teacher_name TEXT NOT NULL DEFAULT '',
  sanad_details TEXT NOT NULL DEFAULT '',
  riwayat_or_books TEXT NOT NULL DEFAULT '',
  levels_text TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS program_enrollments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  program_id INTEGER NOT NULL REFERENCES scientific_programs(id) ON DELETE CASCADE,
  student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
  applicant_name TEXT NOT NULL,
  applicant_phone TEXT NOT NULL,
  age INTEGER,
  current_level TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'active', 'completed', 'rejected')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_scientific_programs_category ON scientific_programs(category, is_active);
CREATE INDEX IF NOT EXISTS idx_program_enrollments_program ON program_enrollments(program_id, status);

INSERT INTO scientific_programs (
  title, category, description, target_audience, age_group, conditions,
  duration, fees, teacher_name, sanad_details, riwayat_or_books, levels_text, is_active
) VALUES
(
  'برنامج إجازات القرآن الكريم بالسند المتصل',
  'quran_ijazah',
  'برنامج متخصص لقراءة القرآن الكريم كاملًا غيبًا على مشايخ الأكاديمية المتقنين لنيل الإجازة بالسند المتصل إلى النبي صلى الله عليه وسلم.',
  'الحافظون لكتاب الله كاملًا المتقنون لأحكام التجويد',
  'الكبار والناشئة (متاح لجميع الأعمار المتقنة)',
  'إتمام حفظ القرآن الكريم كاملًا واجتياز اختبار القبول والمشافهة',
  'حسب مستوى وإتقان المتقدم',
  'تحددها إدارة الأكاديمية',
  'يُحدد من قِبل إدارة الأكاديمية',
  'تُضاف تفاصيل السند المعتمد لكل مجيز من إدارة الأكاديمية',
  'حفص عن عاصم (وغيرها من الروايات المعتمدة بالأكاديمية)',
  'المستوى الأول: التأهيل والضبط | المستوى الثاني: العرض والختمة | المستوى الثالث: الإجازة بالسند',
  1
),
(
  'دورات التجويد التأسيسية والتأهيلية للإجازة',
  'tajweed_course',
  'دورات متدرجة لتعليم أحكام التجويد نظريًا وتطبيقيًا لجميع الفئات العمرية، وتأهيل الطلاب للإجازة بالسند المتصل إلى النبي صلى الله عليه وسلم.',
  'الكبار والصغار والمبتدئون والمتقدمون',
  'جميع الفئات العمرية (كبار وصغار)',
  'الالتزام بالحضور والمذاكرة والتطبيق العملي',
  '12 أسبوعًا للمستوى',
  'تحددها إدارة الأكاديمية',
  'يُحدد من قِبل إدارة الأكاديمية',
  'مؤهلة لبرامج الإجازة بالسند المتصل بالأكاديمية',
  'تحفة الأطفال، الجزرية، والتطبيق العملي على التلاوة',
  'تأسيسي | متوسط | متقدم | تأهيلي للإجازة',
  1
),
(
  'إجازات وبرامج الحديث الشريف',
  'hadith_ijazah',
  'برامج علمية لدراسة وقراءة مختارات من الأحاديث النبوية الشريفة ومتون السنة النبوية مع بيان شروط الإجازة وطريقة الدراسة.',
  'طلبة العلم والراغبون في دراسة السنة النبوية',
  'الكبار والناشئة',
  'الانتظام في مجالس القراءة والسماع واجتياز الضبط المطلوب',
  'حسب الكتاب أو المتن المقرر',
  'تحددها إدارة الأكاديمية',
  'يُحدد من قِبل إدارة الأكاديمية',
  'تُعرض بيانات السند المعتمد عند إدراجها من إدارة الأكاديمية',
  'الأربعون النووية وغيرها من الكتب والأحاديث المعتمدة بالأكاديمية',
  'سماع وقراءة | مدارسة | إجازة',
  1
);
