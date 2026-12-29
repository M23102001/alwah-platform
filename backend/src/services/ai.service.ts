import type { AuthUser } from '../types/env';

export interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

export type AssistantMode = 'qa' | 'coach' | 'tafsir' | 'mutashabihat' | 'kids';

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: { message?: string };
}

function normalizeArabicForSearch(text: string): string {
  return text
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

async function buildUserContextSummary(db: D1Database, user: AuthUser, lang: 'ar' | 'en'): Promise<string> {
  if (user.role === 'student' && user.studentId) {
    const profile = await db
      .prepare(
        `SELECT s.current_surah, qs.name_ar AS surah_name,
                (SELECT COUNT(*) FROM surah_exams e WHERE e.student_id = s.id AND e.passed = 1) AS passed_exams
         FROM students s
         LEFT JOIN quran_surahs qs ON qs.number = s.current_surah
         WHERE s.id = ?`
      )
      .bind(user.studentId)
      .first<{ current_surah: number; surah_name: string | null; passed_exams: number }>();

    if (profile) {
      return lang === 'en'
        ? `User is student "${user.name}", currently memorizing Surah ${profile.surah_name ?? profile.current_surah} (#${profile.current_surah}), and passed ${profile.passed_exams} Surah exams.`
        : `المستخدم طالب اسمه "${user.name}"، يحفظ حالياً سورة ${profile.surah_name ?? profile.current_surah}، واجتاز ${profile.passed_exams} اختبارات سور.`;
    }
  }
  return lang === 'en'
    ? `User "${user.name}" with role (${user.role}).`
    : `المستخدم اسمه "${user.name}" بدور (${user.role}).`;
}

async function findRelevantSurah(db: D1Database, message: string) {
  try {
    const allSurahs = await db
      .prepare('SELECT number, name_ar, ayah_count FROM quran_surahs ORDER BY number ASC')
      .all<{ number: number; name_ar: string; ayah_count: number }>();
    const normMsg = normalizeArabicForSearch(message);
    for (const s of allSurahs.results) {
      const cleanName = normalizeArabicForSearch(s.name_ar).replace(/^سوره\s+/, '');
      if (cleanName && cleanName.length >= 2 && normMsg.includes(cleanName)) {
        return s;
      }
    }
  } catch {
    // non-fatal
  }
  return null;
}

export async function askAlwahAssistant(
  db: D1Database,
  geminiApiKey: string,
  user: AuthUser,
  message: string,
  history: ChatTurn[],
  lang: 'ar' | 'en',
  mode: AssistantMode = 'qa',
  workersAi?: Ai
): Promise<{ reply: string; provider: string; citedSources: string }> {
  const [userContext, sourcesRes, methodsRes, entriesRes, matchedSurah] = await Promise.all([
    buildUserContextSummary(db, user, lang),
    db
      .prepare(`SELECT title, author, category, edition_info FROM ai_knowledge_sources WHERE is_approved = 1 LIMIT 20`)
      .all<{ title: string; author: string; category: string; edition_info: string }>()
      .catch(() => ({ results: [] })),
    db
      .prepare(`SELECT name_ar, name_en, prompt_instructions FROM ai_memorization_methods WHERE is_active = 1 ORDER BY sort_order ASC`)
      .all<{ name_ar: string; name_en: string; prompt_instructions: string }>()
      .catch(() => ({ results: [] })),
    db
      .prepare(
        `SELECT e.entry_type, e.title, e.content, e.chain_or_grade, s.title AS source_title, s.author AS source_author
         FROM ai_knowledge_entries e
         LEFT JOIN ai_knowledge_sources s ON s.id = e.source_id
         WHERE e.is_approved = 1
           AND (e.title LIKE ? OR e.content LIKE ? OR ? LIKE '%' || e.title || '%')
         ORDER BY e.id DESC LIMIT 5`
      )
      .bind(`%${message.slice(0, 30)}%`, `%${message.slice(0, 30)}%`, message)
      .all<{
        entry_type: string;
        title: string;
        content: string;
        chain_or_grade: string;
        source_title: string | null;
        source_author: string | null;
      }>()
      .catch(() => ({ results: [] })),
    findRelevantSurah(db, message),
  ]);

  const approvedSourcesText = sourcesRes.results
    .map((s) => `- ${s.title} (${s.author}${s.edition_info ? ` — ${s.edition_info}` : ''})`)
    .join('\n');

  const methodsText = methodsRes.results
    .map((m) => `- ${lang === 'en' ? m.name_en || m.name_ar : m.name_ar}: ${m.prompt_instructions}`)
    .join('\n');

  const matchedEntriesText = entriesRes.results
    .map(
      (e) =>
        `[${e.entry_type}] ${e.title}: ${e.content}${
          e.source_title ? ` (${lang === 'en' ? 'Source' : 'المصدر'}: ${e.source_title} - ${e.source_author ?? ''})` : ''
        }${e.chain_or_grade ? ` [${e.chain_or_grade}]` : ''}`
    )
    .join('\n');

  const modeRules =
    mode === 'coach'
      ? `وضع الجلسة الحالي: مدرّس الحفظ الذكي (AI Memorization Coach).
اتبع طرق الحفظ المعتمدة في الأكاديمية خطوة بخطوة:
${methodsText}
لا تعرض النص كاملاً أثناء الاختبار؛ قسّم المقطع لوحدات، اربط بالكلمات المفتاحية، وإذا أخطأ الطالب أعطه تلميحاً بالرابط الذهني دون كشف الإجابة مباشرة.`
      : mode === 'tafsir'
      ? `وضع الجلسة الحالي: التفسير والهدايات وأسباب النزول.
قدّم الإجابة منظمة بوضوح في محاور:
1. نص الآية (بدقة تامة دون تحريف).
2. شرح المفردات.
3. التفسير من المصادر المعتمدة (ابن كثير / السعدي / الطبري / القرطبي).
4. سبب النزول إن ثبت فقط (ولا تخترع سبباً).
5. الهدايات والفوائد الإيمانية والتربوية وسؤال للتدبر.`
      : mode === 'mutashabihat'
      ? `وضع الجلسة الحالي: المتشابهات القرآنية. وضّح المواضع المتشابهة لفظياً، سبب اختلاف السياق، ورابط التثبيت، ثم اختبر الطالب بسؤال قصير.`
      : mode === 'kids'
      ? `وضع الجلسة الحالي: معلّم الأطفال وغير الناطقين بالعربية (Kids & Non-Native Friendly Teacher).
استخدم أسلوباً لطيفاً مشجعاً جداً وجمل قصيرة وواضحة، مع توضيح معاني الكلمات الصعبة (ونطق مبسّط Transliteration عند الإجابة بالإنجليزية)، وطرح سؤال ممتع في النهاية.`
      : `أجب بدقة علمية وتربوية واضحة ومبسطة، واذكر المصادر المعتمدة عند الاستشهاد بالتفسير أو التجويد.`;

  const systemInstruction = [
    'أنت "المساعد العلمي ومدرّس الحفظ الذكي لأكاديمية أَلْوَاح" — مساعد قرآني وتعليمي للغة العربية والتجويد يعمل تحت إشراف الشيوخ والمعلمين وليس بديلاً عنهم.',
    'قواعد صارمة: لا تفتِ بأحكام شرعية مستقلة خارج قاعدة المعرفة المعتمدة، ولا تخترع أسباب نزول أو أحاديث، ولا تمنح إجازات قرآنية.',
    `سياق المستخدم الحالي: ${userContext}`,
    matchedSurah
      ? `السورة المذكورة في السؤال: ${matchedSurah.name_ar} (رقم ${matchedSurah.number}، عدد آياتها ${matchedSurah.ayah_count}).`
      : '',
    modeRules,
    approvedSourcesText ? `المصادر العلمية المعتمدة في الأكاديمية:\n${approvedSourcesText}` : '',
    matchedEntriesText ? `مقتطفات مطابقة من قاعدة معرفة الأكاديمية:\n${matchedEntriesText}` : '',
    lang === 'en'
      ? 'Respond in clear, warm English. Include Arabic Quranic verses/words with full diacritics (tashkeel) and helpful transliteration when teaching non-native speakers.'
      : 'أجب بلغة عربية فصيحة واضحة وميسّرة ومشجعة مع التشكيل للآيات القرآنية.',
  ]
    .filter(Boolean)
    .join('\n\n');

  const contents = [
    ...history.slice(-10).map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user',
      parts: [{ text: message }],
    },
  ];

  let reply = '';
  let provider = 'fallback';
  const cited = entriesRes.results
    .map((e) => e.source_title)
    .filter(Boolean)
    .join('، ');

  if (geminiApiKey) {
    try {
      const controller = new AbortController();
      const t = setTimeout(() => controller.abort(), 15_000);
      try {
        const response = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': geminiApiKey,
            },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemInstruction }] },
              contents,
              generationConfig: {
                temperature: 0.45,
                maxOutputTokens: 1200,
              },
            }),
            signal: controller.signal,
          }
        );
        const data = (await response.json().catch(() => null)) as GeminiResponse | null;
        if (response.ok) {
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
          if (text) {
            reply = text;
            provider = 'gemini';
          }
        } else {
          console.error('Gemini API error:', response.status, data?.error?.message ?? 'unknown');
        }
      } finally {
        clearTimeout(t);
      }
    } catch (err) {
      console.error('Gemini fetch failed:', err instanceof Error ? err.message : String(err));
    }
  }

  if (!reply && workersAi) {
    const cfModels = [
      '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
      '@cf/google/gemma-3-12b-it',
      '@cf/meta/llama-3.1-8b-instruct',
    ] as const;

    const aiMessages = [
      { role: 'system' as const, content: systemInstruction },
      ...history.slice(-8).map((turn) => ({
        role: turn.role === 'model' ? ('assistant' as const) : ('user' as const),
        content: turn.text,
      })),
      { role: 'user' as const, content: message },
    ];

    for (const model of cfModels) {
      try {
        const res = (await (workersAi as unknown as {
          run: (m: string, input: unknown) => Promise<{ response?: string }>;
        }).run(model, {
          messages: aiMessages,
          max_tokens: 1024,
          temperature: 0.45,
        })) as { response?: string } | null;

        const text = res?.response?.trim();
        if (text) {
          reply = text;
          provider = `workers_ai:${model}`;
          break;
        }
      } catch (err) {
        console.error('Workers AI model failed:', model, err instanceof Error ? err.message : String(err));
      }
    }
  }

  if (!reply) {
    if (entriesRes.results.length > 0) {
      reply = entriesRes.results
        .map(
          (e) =>
            `• **${e.title}** (${e.entry_type})\n${e.content}${
              e.source_title ? `\n📚 ${lang === 'en' ? 'Source' : 'المصدر'}: ${e.source_title}` : ''
            }`
        )
        .join('\n\n');
      provider = 'knowledge_base';
    } else if (mode === 'coach') {
      const targetSurah = matchedSurah
        ? lang === 'en'
          ? `Surah ${matchedSurah.name_ar} (${matchedSurah.ayah_count} ayat)`
          : `سورة ${matchedSurah.name_ar} (${matchedSurah.ayah_count} آية)`
        : lang === 'en'
          ? 'the passage you choose'
          : 'المقطع الذي حددته';
      reply =
        lang === 'en'
          ? [
              `Welcome, ${user.name}, to **Alwah Smart Memorization Coach** 🌿`,
              `We will practice **${targetSurah}** step by step using our academy methods.`,
              `Please tell me the exact verse range you want to start with (e.g., Ayat 1 to 5).`,
            ].join('\n\n')
          : [
              `أهلاً بك يا ${user.name} في **مدرّس الحفظ الذكي** لأكاديمية أَلْوَاح 🌿`,
              `سنعمل معاً على **${targetSurah}** بالخطوات المعتمدة:`,
              ...methodsRes.results.slice(0, 4).map((m, idx) => `${idx + 1}. **${m.name_ar}**: ${m.prompt_instructions}`),
              `اكتب لي الآن رقم الآيات التي تريد البدء بها (مثال: من آية 1 إلى 5) وسأتابع معك خطوة بخطوة.`,
            ].join('\n\n');
    } else if (matchedSurah) {
      reply =
        lang === 'en'
          ? [
              `📖 **${matchedSurah.name_ar}** — Surah #${matchedSurah.number} | ${matchedSurah.ayah_count} ayat`,
              `I couldn't reach the live AI engine at this moment. Please try again in a few seconds, or browse the Mushaf and approved academy references.`,
            ].join('\n\n')
          : [
              `📖 **${matchedSurah.name_ar}** — رقم السورة: ${matchedSurah.number} | عدد الآيات: ${matchedSurah.ayah_count}`,
              `المصادر المعتمدة في الأكاديمية لهذا البحث:\n${approvedSourcesText || 'تفسير ابن كثير، السعدي، الطبري، القرطبي'}`,
              `تعذّر الوصول لمحرك الذكاء الاصطناعي لحظياً — جرّب إرسال سؤالك مرة أخرى بعد ثوانٍ.`,
            ].join('\n\n');
    } else {
      reply =
        lang === 'en'
          ? `Welcome ${user.name} to **Alwah Scientific Assistant** 🌿\nI experienced a temporary delay connecting to the AI model. Please resend your question in a moment, or ask about a specific Surah name or switch to **Memorization Coach** / **Kids Tutor** mode.`
          : `أهلاً بك يا ${user.name} في **المساعد العلمي لأكاديمية أَلْوَاح** 🌿\nواجهت بطئاً مؤقتاً في الاتصال بمحرك الذكاء الاصطناعي. أعد إرسال سؤالك بعد لحظات، أو اذكر اسم السورة مباشرة أو اختر وضع **مدرّس الحفظ الذكي** أو **معلّم الأطفال**.`;
    }
  }

  await db
    .prepare(
      `INSERT INTO ai_interaction_logs (user_id, student_id, mode, user_message, bot_reply, cited_sources)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .bind(user.id, user.studentId ?? null, mode, message, reply, cited || provider)
    .run()
    .catch(() => {});

  return { reply, provider, citedSources: cited };
}
