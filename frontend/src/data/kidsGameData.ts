export interface BilingualQuestion {
  q: string;
  qEn: string;
  options: string[];
  optionsEn: string[];
  answer: number;
  explanation: string;
  explanationEn: string;
}

export interface ArabicLetterCard {
  letter: string;
  nameAr: string;
  nameEn: string;
  initial: string;
  medial: string;
  final: string;
  soundHint: string;
  example: string;
  exampleEn: string;
}

export const ARABIC_LETTERS: ArabicLetterCard[] = [
  { letter: 'أ', nameAr: 'ألف', nameEn: 'Alif', initial: 'أ', medial: 'ـأ', final: 'ـا', soundHint: 'aa / a', example: 'أَسَد', exampleEn: 'Asad (Lion)' },
  { letter: 'ب', nameAr: 'باء', nameEn: 'Ba', initial: 'بـ', medial: 'ـبـ', final: 'ـب', soundHint: 'b', example: 'بَيْت', exampleEn: 'Bayt (House)' },
  { letter: 'ت', nameAr: 'تاء', nameEn: 'Ta', initial: 'تـ', medial: 'ـتـ', final: 'ـت', soundHint: 't', example: 'تَمْر', exampleEn: 'Tamr (Date)' },
  { letter: 'ث', nameAr: 'ثاء', nameEn: 'Tha', initial: 'ثـ', medial: 'ـثـ', final: 'ـث', soundHint: 'th (soft)', example: 'ثَمَر', exampleEn: 'Thamar (Fruit)' },
  { letter: 'ج', nameAr: 'جيم', nameEn: 'Jeem', initial: 'جـ', medial: 'ـجـ', final: 'ـج', soundHint: 'j', example: 'جَنَّة', exampleEn: 'Jannah (Garden)' },
  { letter: 'ح', nameAr: 'حاء', nameEn: 'Ha', initial: 'حـ', medial: 'ـحـ', final: 'ـح', soundHint: 'ḥ (deep h)', example: 'حَمْد', exampleEn: 'Hamd (Praise)' },
  { letter: 'خ', nameAr: 'خاء', nameEn: 'Kha', initial: 'خـ', medial: 'ـخـ', final: 'ـخ', soundHint: 'kh', example: 'خَيْر', exampleEn: 'Khayr (Good)' },
  { letter: 'د', nameAr: 'دال', nameEn: 'Dal', initial: 'د', medial: 'ـد', final: 'ـد', soundHint: 'd', example: 'دِين', exampleEn: 'Deen (Religion)' },
  { letter: 'ذ', nameAr: 'ذال', nameEn: 'Dhal', initial: 'ذ', medial: 'ـذ', final: 'ـذ', soundHint: 'dh (like this)', example: 'ذِكْر', exampleEn: 'Dhikr (Remembrance)' },
  { letter: 'ر', nameAr: 'راء', nameEn: 'Ra', initial: 'ر', medial: 'ـر', final: 'ـر', soundHint: 'r', example: 'رَحْمَة', exampleEn: 'Rahmah (Mercy)' },
  { letter: 'ز', nameAr: 'زاي', nameEn: 'Zay', initial: 'ز', medial: 'ـز', final: 'ـز', soundHint: 'z', example: 'زَكَاة', exampleEn: 'Zakah (Charity)' },
  { letter: 'س', nameAr: 'سين', nameEn: 'Seen', initial: 'سـ', medial: 'ـسـ', final: 'ـس', soundHint: 's', example: 'سَلَام', exampleEn: 'Salam (Peace)' },
  { letter: 'ش', nameAr: 'شين', nameEn: 'Sheen', initial: 'شـ', medial: 'ـشـ', final: 'ـش', soundHint: 'sh', example: 'شَمْس', exampleEn: 'Shams (Sun)' },
  { letter: 'ص', nameAr: 'صاد', nameEn: 'Sad', initial: 'صـ', medial: 'ـصـ', final: 'ـص', soundHint: 'ṣ (heavy s)', example: 'صَلَاة', exampleEn: 'Salah (Prayer)' },
  { letter: 'ض', nameAr: 'ضاد', nameEn: 'Dad', initial: 'ضـ', medial: 'ـضـ', final: 'ـض', soundHint: 'ḍ (heavy d)', example: 'ضُحَى', exampleEn: 'Duha (Morning)' },
  { letter: 'ط', nameAr: 'طاء', nameEn: 'Ta (heavy)', initial: 'طـ', medial: 'ـطـ', final: 'ـط', soundHint: 'ṭ (heavy t)', example: 'طَيِّب', exampleEn: 'Tayyib (Good/Pure)' },
  { letter: 'ظ', nameAr: 'ظاء', nameEn: 'Zha (heavy)', initial: 'ظـ', medial: 'ـظـ', final: 'ـظ', soundHint: 'ẓ (heavy dh)', example: 'ظِلّ', exampleEn: 'Zill (Shade)' },
  { letter: 'ع', nameAr: 'عين', nameEn: 'Ayn', initial: 'عـ', medial: 'ـعـ', final: 'ـع', soundHint: 'ʿ (throat)', example: 'عِلْم', exampleEn: 'Ilm (Knowledge)' },
  { letter: 'غ', nameAr: 'غين', nameEn: 'Ghayn', initial: 'غـ', medial: 'ـغـ', final: 'ـغ', soundHint: 'gh', example: 'غَفُور', exampleEn: 'Ghafoor (Forgiving)' },
  { letter: 'ف', nameAr: 'فاء', nameEn: 'Fa', initial: 'فـ', medial: 'ـفـ', final: 'ـف', soundHint: 'f', example: 'فَلَق', exampleEn: 'Falaq (Daybreak)' },
  { letter: 'ق', nameAr: 'قاف', nameEn: 'Qaf', initial: 'قـ', medial: 'ـقـ', final: 'ـق', soundHint: 'q (deep k)', example: 'قُرْآن', exampleEn: 'Quran' },
  { letter: 'ك', nameAr: 'كاف', nameEn: 'Kaf', initial: 'كـ', medial: 'ـكـ', final: 'ـك', soundHint: 'k', example: 'كِتَاب', exampleEn: 'Kitab (Book)' },
  { letter: 'ل', nameAr: 'لام', nameEn: 'Lam', initial: 'لـ', medial: 'ـلـ', final: 'ـل', soundHint: 'l', example: 'لَيْل', exampleEn: 'Layl (Night)' },
  { letter: 'م', nameAr: 'ميم', nameEn: 'Meem', initial: 'مـ', medial: 'ـمـ', final: 'ـم', soundHint: 'm', example: 'مَسْجِد', exampleEn: 'Masjid (Mosque)' },
  { letter: 'ن', nameAr: 'نون', nameEn: 'Noon', initial: 'نـ', medial: 'ـنـ', final: 'ـن', soundHint: 'n', example: 'نُور', exampleEn: 'Noor (Light)' },
  { letter: 'ه', nameAr: 'هاء', nameEn: 'Ha (soft)', initial: 'هـ', medial: 'ـهـ', final: 'ـه', soundHint: 'h', example: 'هُدًى', exampleEn: 'Huda (Guidance)' },
  { letter: 'و', nameAr: 'واو', nameEn: 'Waw', initial: 'و', medial: 'ـو', final: 'ـو', soundHint: 'w / oo', example: 'وَقْت', exampleEn: 'Waqt (Time)' },
  { letter: 'ي', nameAr: 'ياء', nameEn: 'Ya', initial: 'يـ', medial: 'ـيـ', final: 'ـي', soundHint: 'y / ee', example: 'يَد', exampleEn: 'Yad (Hand)' },
];

export interface AyahOrderItem {
  surah: string;
  surahEn: string;
  words: string[];
  meaningEn: string;
}

export const AYAH_ORDER_PUZZLES: AyahOrderItem[] = [
  {
    surah: 'الفاتحة: 1',
    surahEn: 'Al-Fatihah 1:1',
    words: ['بِسْمِ', 'اللَّهِ', 'الرَّحْمَٰنِ', 'الرَّحِيمِ'],
    meaningEn: 'In the name of Allah, the Entirely Merciful, the Especially Merciful',
  },
  {
    surah: 'الفاتحة: 2',
    surahEn: 'Al-Fatihah 1:2',
    words: ['الْحَمْدُ', 'لِلَّهِ', 'رَبِّ', 'الْعَالَمِينَ'],
    meaningEn: 'All praise is due to Allah, Lord of the worlds',
  },
  {
    surah: 'الإخلاص: 1',
    surahEn: 'Al-Ikhlas 112:1',
    words: ['قُلْ', 'هُوَ', 'اللَّهُ', 'أَحَدٌ'],
    meaningEn: 'Say, He is Allah, One',
  },
  {
    surah: 'الإخلاص: 4',
    surahEn: 'Al-Ikhlas 112:4',
    words: ['وَلَمْ', 'يَكُن', 'لَّهُ', 'كُفُوًا', 'أَحَدٌ'],
    meaningEn: 'Nor is there to Him any equivalent',
  },
  {
    surah: 'الفلق: 1',
    surahEn: 'Al-Falaq 113:1',
    words: ['قُلْ', 'أَعُوذُ', 'بِرَبِّ', 'الْفَلَقِ'],
    meaningEn: 'Say, I seek refuge in the Lord of daybreak',
  },
  {
    surah: 'الناس: 1',
    surahEn: 'An-Nas 114:1',
    words: ['قُلْ', 'أَعُوذُ', 'بِرَبِّ', 'النَّاسِ'],
    meaningEn: 'Say, I seek refuge in the Lord of mankind',
  },
  {
    surah: 'الكوثر: 1',
    surahEn: 'Al-Kawthar 108:1',
    words: ['إِنَّا', 'أَعْطَيْنَاكَ', 'الْكَوْثَرَ'],
    meaningEn: 'Indeed, We have granted you Al-Kawthar',
  },
  {
    surah: 'الكوثر: 2',
    surahEn: 'Al-Kawthar 108:2',
    words: ['فَصَلِّ', 'لِرَبِّكَ', 'وَانْحَرْ'],
    meaningEn: 'So pray to your Lord and sacrifice',
  },
  {
    surah: 'العصر: 2',
    surahEn: 'Al-Asr 103:2',
    words: ['إِنَّ', 'الْإِنسَانَ', 'لَفِي', 'خُسْرٍ'],
    meaningEn: 'Indeed, mankind is in loss',
  },
  {
    surah: 'الشرح: 5',
    surahEn: 'Ash-Sharh 94:5',
    words: ['فَإِنَّ', 'مَعَ', 'الْعُسْرِ', 'يُسْرًا'],
    meaningEn: 'For indeed, with hardship comes ease',
  },
  {
    surah: 'النصر: 1',
    surahEn: 'An-Nasr 110:1',
    words: ['إِذَا', 'جَاءَ', 'نَصْرُ', 'اللَّهِ', 'وَالْفَتْحُ'],
    meaningEn: 'When the victory of Allah has come and the conquest',
  },
  {
    surah: 'التين: 4',
    surahEn: 'At-Tin 95:4',
    words: ['لَقَدْ', 'خَلَقْنَا', 'الْإِنسَانَ', 'فِي', 'أَحْسَنِ', 'تَقْوِيمٍ'],
    meaningEn: 'We have certainly created man in the best of stature',
  },
];

export interface TajweedSpotItem {
  snippet: string;
  highlight: string;
  rule: 'ghunnah' | 'qalqalah' | 'idgham' | 'ikhfa' | 'izhar' | 'madd';
  tipAr: string;
  tipEn: string;
}

export const TAJWEED_RULE_LABELS: Record<TajweedSpotItem['rule'], { ar: string; en: string; color: string }> = {
  ghunnah: { ar: 'غُنَّة (حركتان)', en: 'Ghunnah (2 counts)', color: 'bg-emerald-600' },
  qalqalah: { ar: 'قَلْقَلَة', en: 'Qalqalah (echo)', color: 'bg-amber-600' },
  idgham: { ar: 'إِدْغَام', en: 'Idgham (merge)', color: 'bg-blue-600' },
  ikhfa: { ar: 'إِخْفَاء', en: 'Ikhfa (hide)', color: 'bg-purple-600' },
  izhar: { ar: 'إِظْهَار', en: 'Izhar (clear)', color: 'bg-teal-600' },
  madd: { ar: 'مَدّ (إطالة)', en: 'Madd (elongation)', color: 'bg-rose-600' },
};

export const TAJWEED_SPOT_ITEMS: TajweedSpotItem[] = [
  { snippet: 'إِنَّا أَعْطَيْنَاكَ', highlight: 'نَّ', rule: 'ghunnah', tipAr: 'نون مشددة فيها غنة أكمل ما تكون حركتين.', tipEn: 'Noon with Shaddah gets a 2-count nasal Ghunnah.' },
  { snippet: 'قُلْ هُوَ اللَّهُ أَحَدٌ', highlight: 'دٌ', rule: 'qalqalah', tipAr: 'حرف الدال من حروف (قُطْبُ جَدّ) عند الوقف يُقلقل.', tipEn: 'Dal (د) is a Qalqalah letter when stopping on it.' },
  { snippet: 'مِن وَرَائِهِمْ', highlight: 'ن وَ', rule: 'idgham', tipAr: 'نون ساكنة بعدها واو: إدغام بغنة (يَنْمُو).', tipEn: 'Noon sakinah before Waw merges with Ghunnah.' },
  { snippet: 'مِن شَرِّ مَا خَلَقَ', highlight: 'ن شَ', rule: 'ikhfa', tipAr: 'نون ساكنة بعدها شين: إخفاء حقيقي بغنة.', tipEn: 'Noon sakinah before Sheen is hidden with Ghunnah.' },
  { snippet: 'مِنْ خَوْفٍ', highlight: 'نْ خَ', rule: 'izhar', tipAr: 'نون ساكنة بعدها خاء (حروف الحلق): إظهار حلقي واضح.', tipEn: 'Noon sakinah before Kha (throat letter) is pronounced clearly.' },
  { snippet: 'وَلَا الضَّالِّينَ', highlight: 'ضَّا', rule: 'madd', tipAr: 'مد لازم كلمي مثقل يُمد 6 حركات.', tipEn: 'Madd Lazim is elongated for 6 counts.' },
  { snippet: 'عَمَّ يَتَسَاءَلُونَ', highlight: 'مَّ', rule: 'ghunnah', tipAr: 'ميم مشددة تغنّ حركتين.', tipEn: 'Meem with Shaddah holds a 2-count Ghunnah.' },
  { snippet: 'مِن بَعْدِ / أَلَمْ نَشْرَحْ — بِرَبِّ الْفَلَقِ', highlight: 'قِ', rule: 'qalqalah', tipAr: 'حرف القاف من حروف القلقلة (قُطْبُ جَدّ) عند الوقف.', tipEn: 'Qaf (ق) bounces softly with Qalqalah when stopping.' },
  { snippet: 'فَمَن يَعْمَلْ', highlight: 'ن يَ', rule: 'idgham', tipAr: 'نون ساكنة بعدها ياء: إدغام بغنة.', tipEn: 'Noon sakinah before Ya merges with Ghunnah.' },
  { snippet: 'مِنْ أَجْلِ', highlight: 'نْ أَ', rule: 'izhar', tipAr: 'نون ساكنة بعدها همزة: إظهار حلقي.', tipEn: 'Noon sakinah before Hamza is clear (Izhar).' },
  { snippet: 'مِن قَبْلُ', highlight: 'ن قَ', rule: 'ikhfa', tipAr: 'نون ساكنة بعدها قاف: إخفاء حقيقي بغنة مفخمة.', tipEn: 'Noon sakinah before Qaf is hidden with a heavy Ghunnah.' },
  { snippet: 'إِذَا جَاءَ نَصْرُ اللَّهِ', highlight: 'جَا', rule: 'madd', tipAr: 'مد متصل واجب يُمد 4 أو 5 حركات.', tipEn: 'Connected Madd (Madd Muttasil) stretches 4–5 counts.' },
];

export const KIDS_FUN_QUESTIONS: BilingualQuestion[] = [
  {
    q: 'ما الحيوان الذكي الذي ذُكر في سورة الفيل وجاء مع أبرهة لهدم الكعبة؟',
    qEn: 'Which giant animal is mentioned in Surah Al-Fil?',
    options: ['الفيل 🐘', 'الأسد 🦁', 'الجمل 🐪', 'الحصان 🐴'],
    optionsEn: ['Elephant 🐘', 'Lion 🦁', 'Camel 🐪', 'Horse 🐴'],
    answer: 0,
    explanation: 'سُمّيت السورة بسورة الفيل وحمى الله بيته الحرام الكعبة.',
    explanationEn: 'Surah Al-Fil tells how Allah protected the Kaabah.',
  },
  {
    q: 'ماذا نقول قبل أن نبدأ الأكل أو قراءة القرآن؟',
    qEn: 'What do we say before eating or starting to read?',
    options: ['بِسْمِ اللَّهِ', 'مَعَ السَّلَامَةِ', 'أَهْلاً', 'شُكْراً'],
    optionsEn: ['Bismillah', 'Goodbye', 'Hello', 'Thank you'],
    answer: 0,
    explanation: 'نقول (بسم الله) طلباً للبركة والتوفيق من الله.',
    explanationEn: 'Saying Bismillah brings Allah’s blessing.',
  },
  {
    q: 'كم عدد الصلوات المفروضة على المسلم كل يوم؟',
    qEn: 'How many daily obligatory prayers (Salah) are there?',
    options: ['5 صلوات', '3 صلوات', '7 صلوات', '10 صلوات'],
    optionsEn: ['5 prayers', '3 prayers', '7 prayers', '10 prayers'],
    answer: 0,
    explanation: 'الفجر والظهر والعصر والمغرب والعشاء — خمس صلوات في اليوم والليلة.',
    explanationEn: 'Fajr, Dhuhr, Asr, Maghrib, and Isha — five daily prayers.',
  },
  {
    q: 'ما الكلمة الطيبة التي نرد بها عند العطس؟',
    qEn: 'What do we say right after we sneeze?',
    options: ['الْحَمْدُ لِلَّهِ', 'مَسَاءُ الْخَيْرِ', 'صَبَاحُ النُّورِ', 'بِسْرُورٍ'],
    optionsEn: ['Alhamdulillah', 'Good evening', 'Good morning', 'Welcome'],
    answer: 0,
    explanation: 'نحمد الله بعد العطس فنقول: الْحَمْدُ لِلَّهِ.',
    explanationEn: 'We thank Allah by saying Alhamdulillah.',
  },
  {
    q: 'أي سورة نقرأها في كل ركعة من صلاتنا؟',
    qEn: 'Which Surah do we recite in every unit (rak‘ah) of prayer?',
    options: ['سورة الفاتحة', 'سورة الكهف', 'سورة الفيل', 'سورة الضحى'],
    optionsEn: ['Surah Al-Fatihah', 'Surah Al-Kahf', 'Surah Al-Fil', 'Surah Ad-Duha'],
    answer: 0,
    explanation: 'سورة الفاتحة هي أم الكتاب وركن في كل ركعة.',
    explanationEn: 'Al-Fatihah is the opening Surah recited in every prayer unit.',
  },
  {
    q: 'أي نبيّ كلم النملة وسمع صوتها؟',
    qEn: 'Which Prophet understood the speech of an ant?',
    options: ['سيدنا سليمان عليه السلام', 'سيدنا نوح عليه السلام', 'سيدنا يونس عليه السلام', 'سيدنا يوسف عليه السلام'],
    optionsEn: ['Prophet Sulayman (Solomon)', 'Prophet Nuh (Noah)', 'Prophet Yunus (Jonah)', 'Prophet Yusuf (Joseph)'],
    answer: 0,
    explanation: 'علّم الله نبيّه سليمان عليه السلام منطق الطير وفهم كلام النملة.',
    explanationEn: 'Allah taught Prophet Sulayman to understand birds and ants.',
  },
  {
    q: 'أي نبيّ ابتلعه الحوت ثم نجّاه الله؟',
    qEn: 'Which Prophet was swallowed by a great whale and saved by Allah?',
    options: ['سيدنا يونس عليه السلام', 'سيدنا إبراهيم عليه السلام', 'سيدنا موسى عليه السلام', 'سيدنا عيسى عليه السلام'],
    optionsEn: ['Prophet Yunus (Jonah)', 'Prophet Ibrahim', 'Prophet Musa', 'Prophet Isa'],
    answer: 0,
    explanation: 'دعا سيدنا يونس في بطن الحوت: لا إله إلا أنت سبحانك إني كنت من الظالمين.',
    explanationEn: 'Prophet Yunus prayed inside the whale and Allah rescued him.',
  },
  {
    q: 'من هي أم المؤمنين التي كان النبي صلى الله عليه وسلم يسابقها؟',
    qEn: 'Which prophet’s ship saved the believers and animals from the flood?',
    options: ['سفينة نوح عليه السلام', 'سفينة هود عليه السلام', 'سفينة صالح عليه السلام', 'سفينة لوط عليه السلام'],
    optionsEn: ['The Ark of Prophet Nuh (Noah)', 'Ship of Hud', 'Ship of Salih', 'Ship of Lut'],
    answer: 0,
    explanation: 'سيدنا نوح عليه السلام بنى السفينة بأمر الله.',
    explanationEn: 'Prophet Nuh built the Ark by Allah’s command.',
  },
  {
    q: 'ما معنى كلمة «رَحْمَة» بالإنجليزية؟',
    qEn: 'What does the Arabic word "Rahmah" (رَحْمَة) mean?',
    options: ['Mercy (رحمة)', 'Sand (رمل)', 'Road (طريق)', 'Door (باب)'],
    optionsEn: ['Mercy', 'Sand', 'Road', 'Door'],
    answer: 0,
    explanation: 'الرحمة (Mercy) من أعظم صفات الله تعالى الرَّحْمَٰن الرَّحِيم.',
    explanationEn: 'Rahmah means mercy — from Allah’s names Ar-Rahman and Ar-Rahim.',
  },
  {
    q: 'ما معنى كلمة «سَلَام» في تحية الإسلام؟',
    qEn: 'What does "Salam" (سَلَام) mean in our Islamic greeting?',
    options: ['السلام والأمان (Peace)', 'الليل (Night)', 'النار (Fire)', 'السفر (Travel)'],
    optionsEn: ['Peace', 'Night', 'Fire', 'Travel'],
    answer: 0,
    explanation: 'تحية الإسلام «السلام عليكم» تعني: السلام والأمان لكم.',
    explanationEn: 'Assalamu Alaykum means "Peace be upon you".',
  },
  {
    q: 'ما اسم الشهر المبارك الذي نصوم فيه؟',
    qEn: 'What is the blessed month in which Muslims fast?',
    options: ['رمضان 🌙', 'محرم', 'صفر', 'ربيع الأول'],
    optionsEn: ['Ramadan 🌙', 'Muharram', 'Safar', 'Rabi al-Awwal'],
    answer: 0,
    explanation: 'شهر رمضان هو الشهر التاسع في السنة الهجرية وفيه أُنزل القرآن.',
    explanationEn: 'Ramadan is the month of fasting in which the Quran was revealed.',
  },
  {
    q: 'ما الحركة التي تكون خطاً مائلاً فوق الحرف مثل (بَ)؟',
    qEn: 'Which Arabic vowel mark sits on top of a letter for an "a" sound (بَ)?',
    options: ['الفتحة (Fatha)', 'الكسرة (Kasra)', 'الضمة (Damma)', 'السكون (Sukoon)'],
    optionsEn: ['Fatha', 'Kasra', 'Damma', 'Sukoon'],
    answer: 0,
    explanation: 'الفتحة شرطة مائلة فوق الحرف نفتح بها الفم مثل: بَ = ba.',
    explanationEn: 'Fatha is a short slant above the letter, giving a short "a" sound.',
  },
  {
    q: 'ما الحركة التي تكون تحت الحرف مثل (بِ)؟',
    qEn: 'Which Arabic vowel mark goes under the letter for an "i" sound (بِ)?',
    options: ['الكسرة (Kasra)', 'الفتحة (Fatha)', 'الضمة (Damma)', 'الشدة (Shaddah)'],
    optionsEn: ['Kasra', 'Fatha', 'Damma', 'Shaddah'],
    answer: 0,
    explanation: 'الكسرة تحت الحرف وتُنطق مثل: بِ = bi.',
    explanationEn: 'Kasra sits beneath the letter, giving a short "i" sound.',
  },
  {
    q: 'كم عدد أركان الإسلام؟',
    qEn: 'How many Pillars of Islam are there?',
    options: ['5 أركان', '4 أركان', '6 أركان', '3 أركان'],
    optionsEn: ['5 pillars', '4 pillars', '6 pillars', '3 pillars'],
    answer: 0,
    explanation: 'الشهادتان، الصلاة، الزكاة، الصوم، والحج لمن استطاع إليه سبيلاً.',
    explanationEn: 'Shahadah, Salah, Zakah, Sawm (fasting), and Hajj.',
  },
  {
    q: 'ما الحشرة النشيطة التي سُميت باسمها سورة كاملة في القرآن؟',
    qEn: 'Which busy insect has a whole Surah named after it in the Quran?',
    options: ['النحل والنمل 🐝🐜', 'الذباب فقط', 'الفراشة', 'الخنفساء'],
    optionsEn: ['Bees & Ants 🐝🐜', 'Butterflies', 'Beetles', 'Dragonflies'],
    answer: 0,
    explanation: 'في القرآن سورة النحل وسورة النمل لتعلم العمل والنظام.',
    explanationEn: 'The Quran has both Surah An-Nahl (The Bee) and Surah An-Naml (The Ant).',
  },
  {
    q: 'ما هي أول سورة في ترتيب المصحف الشريف؟',
    qEn: 'What is the very first Surah in the Mushaf?',
    options: ['سورة الفاتحة', 'سورة البقرة', 'سورة الناس', 'سورة الإخلاص'],
    optionsEn: ['Surah Al-Fatihah', 'Surah Al-Baqarah', 'Surah An-Nas', 'Surah Al-Ikhlas'],
    answer: 0,
    explanation: 'سورة الفاتحة أول سورة في المصحف وآياتها سبع آيات.',
    explanationEn: 'Al-Fatihah is Surah #1 and has 7 verses.',
  },
];

// Fix question 8 Arabic text so AR and EN ask the exact same question!
KIDS_FUN_QUESTIONS[7] = {
  q: 'ما اسم السفينة المباركة التي نجّى الله بها المؤمنين والحيوانات من الطوفان؟',
  qEn: 'Which prophet’s ship saved the believers and animals from the flood?',
  options: ['سفينة نوح عليه السلام', 'سفينة هود عليه السلام', 'سفينة صالح عليه السلام', 'سفينة لوط عليه السلام'],
  optionsEn: ['The Ark of Prophet Nuh (Noah)', 'Ship of Hud', 'Ship of Salih', 'Ship of Lut'],
  answer: 0,
  explanation: 'سيدنا نوح عليه السلام بنى السفينة بأمر الله ونجا بها المؤمنون.',
  explanationEn: 'Prophet Nuh built the Ark by Allah’s command and the believers were saved.',
};

export const EXTRA_PUZZLE_PAIRS: Array<[string, string]> = [
  ['الشمس', 'Sun ☀️'],
  ['القمر', 'Moon 🌙'],
  ['الكتاب', 'Book 📖'],
  ['النور', 'Light ✨'],
  ['الماء', 'Water 💧'],
  ['الرحمة', 'Mercy 💛'],
  ['السلام', 'Peace 🕊️'],
  ['المسجد', 'Mosque 🕌'],
  ['العلم', 'Knowledge 📚'],
  ['الصبر', 'Patience 🌿'],
];
