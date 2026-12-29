-- Master System Migration: AI Bot Admin Panel, Quranic Knowledge Base (RAG), Smart Memorization Coach, Parent Portal, and Audit Logs

CREATE TABLE IF NOT EXISTS ai_knowledge_sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'tafsir',
  edition_info TEXT DEFAULT '',
  is_approved INTEGER NOT NULL DEFAULT 1,
  is_favorite INTEGER NOT NULL DEFAULT 0,
  content_summary TEXT DEFAULT '',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ai_knowledge_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id INTEGER REFERENCES ai_knowledge_sources(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL DEFAULT 'tafsir',
  surah_number INTEGER,
  ayah_from INTEGER,
  ayah_to INTEGER,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  chain_or_grade TEXT DEFAULT '',
  is_approved INTEGER NOT NULL DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ai_memorization_methods (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_ar TEXT NOT NULL,
  prompt_instructions TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS ai_interaction_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
  mode TEXT NOT NULL DEFAULT 'qa',
  user_message TEXT NOT NULL,
  bot_reply TEXT NOT NULL,
  cited_sources TEXT DEFAULT '',
  admin_rating INTEGER,
  admin_review_note TEXT DEFAULT '',
  reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ai_memorization_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  surah_number INTEGER NOT NULL,
  ayah_from INTEGER NOT NULL DEFAULT 1,
  ayah_to INTEGER NOT NULL DEFAULT 5,
  mastery_score INTEGER NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0,
  next_review_date TEXT,
  weak_words TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS parent_students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parent_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  relationship TEXT NOT NULL DEFAULT 'ولي أمر',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(parent_user_id, student_id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  user_name TEXT DEFAULT '',
  user_role TEXT DEFAULT '',
  action TEXT NOT NULL,
  target_type TEXT DEFAULT '',
  target_id TEXT DEFAULT '',
  details TEXT DEFAULT '',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Seed approved core Tafsir & Knowledge sources
INSERT OR IGNORE INTO ai_knowledge_sources (id, title, author, category, edition_info, is_approved, content_summary) VALUES
(1, 'جامع البيان في تأويل القرآن (تفسير الطبري)', 'الإمام محمد بن جرير الطبري', 'tafsir', 'دار هجر — تحقيق د. عبد الله التركي', 1, 'مرجع أمهات التفاسير بالمأثور وبيان وجوه القراءات والأقوال.'),
(2, 'تفسير القرآن العظيم (تفسير ابن كثير)', 'الحافظ إسماعيل بن كثير الدمشقي', 'tafsir', 'دار طيبة — تحقيق سامي السلامة', 1, 'تفسير القرآن بالقرآن والسنة وأقوال السلف الصالح.'),
(3, 'الجامع لأحكام القرآن (تفسير القرطبي)', 'الإمام محمد بن أحمد القرطبي', 'tafsir', 'دار الكتب المصرية', 1, 'تفسير جامع لأحكام القرآن والهدايات التشريعية واللغوية.'),
(4, 'معالم التنزيل (تفسير البغوي)', 'الإمام الحسين بن مسعود البغوي', 'tafsir', 'دار طيبة', 1, 'تفسير موجز موثوق خالٍ من الروايات الواهية.'),
(5, 'تيسير الكريم الرحمن في تفسير كلام المنان (تفسير السعدي)', 'الشيخ عبد الرحمن بن ناصر السعدي', 'tafsir', 'مؤسسة الرسالة', 1, 'تفسير تربوي وإيماني ميسر يبرز الهدايات والمقاصد.'),
(6, 'التحرير والتنوير', 'الإمام محمد الطاهر بن عاشور', 'tafsir', 'الدار التونسية للنشر', 1, 'تفسير متخصص في البلاغة القرآنية ومقاصد السور وترابط الآيات.'),
(7, 'لباب النقول في أسباب النزول', 'الإمام جلال الدين السيوطي', 'asbab_alnuzul', 'دار المعرفة', 1, 'مرجع معتمد في أسباب النزول ودرجة الروايات.');

-- Seed 7 Smart Memorization Methods
INSERT OR IGNORE INTO ai_memorization_methods (slug, name_ar, name_en, description_ar, prompt_instructions, is_active, sort_order) VALUES
('chunking', 'التجزئة (Chunking)', 'Chunking', 'تقسيم المقطع القرآني إلى وحدات صغيرة مترابطة المعنى ثم ربط كل وحدة بالتالية.', 'قسّم الآيات إلى وحدات قصيرة متماسكة المعنى، واشرح معنى كل وحدة قبل الانتقال للتالية.', 1, 1),
('association', 'الربط الذهني (Association)', 'Mental Association', 'ربط الآيات بالكلمات المفتاحية والمعاني وتسلسل الأحداث والصور الذهنية.', 'استخرج الكلمات المفتاحية واربط نهاية كل آية ببداية الآية التالية برابط ذهني واضح.', 1, 2),
('mind_map', 'الخرائط الذهنية', 'Mind Mapping', 'رسم خريطة لموضوع السورة والمقطع وتسلسل الأفكار الرئيسية.', 'اعرض خريطة موضوعية مختصرة للمقطع توضح المحور العام والأفكار المتسلسلة.', 1, 3),
('active_recall', 'الاستدعاء النشط (Active Recall)', 'Active Recall', 'اختبار الطالب بإخفاء جزء من الآية أو طلب إكمالها من الذاكرة مع تلميح تدريجي عند الخطأ.', 'لا تعرض النص كاملاً أثناء الاختبار؛ اعرض بداية الآية واطلب الإكمال، وإذا أخطأ قدم تلميحاً بالرابط الذهني.', 1, 4),
('spaced_repetition', 'التكرار المتباعد (Spaced Repetition)', 'Spaced Repetition', 'تحديد مواعيد المراجعة القادمة بناءً على درجة الإتقان وتاريخ الحفظ.', 'اقترح جدول مراجعة متباعد (بعد يوم، 3 أيام، أسبوع، شهر) حسب مستوى ثبات الطالب.', 1, 5),
('cumulative_recitation', 'التسميع التراكمي', 'Cumulative Recitation', 'دمج المقطع الجديد مع المقاطع السابقة تدريجياً لتثبيت السرد المتواصل.', 'بعد إتقان كل وحدة، اطلب من الطالب تسميعها مع الوحدة السابقة متصلة.', 1, 6),
('mutashabihat', 'المتشابهات القرآنية', 'Quranic Mutashabihat', 'توضيح الآيات المتشابهة لفظياً وسبب اختلاف السياق وضبط الفروق.', 'نبّه على أي موضع متشابه لفظياً في المقطع واذكر الفارق السياقي ورابط التثبيت.', 1, 7);

CREATE INDEX IF NOT EXISTS idx_ai_entries_surah ON ai_knowledge_entries(surah_number, entry_type);
CREATE INDEX IF NOT EXISTS idx_ai_logs_user ON ai_interaction_logs(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ai_mem_student ON ai_memorization_profiles(student_id, surah_number);
CREATE INDEX IF NOT EXISTS idx_parent_students_parent ON parent_students(parent_user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at);
