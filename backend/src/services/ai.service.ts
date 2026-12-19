import type { AuthUser } from '../types/env';
import { AppError } from '../utils/response';

export interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: { message?: string };
}

async function buildUserContextSummary(db: D1Database, user: AuthUser): Promise<string> {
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
      return `المستخدم طالب اسمه "${user.name}"، يحفظ حالياً سورة ${profile.surah_name ?? profile.current_surah}، واجتاز ${profile.passed_exams} اختبارات سور.`;
    }
  }
  return `المستخدم اسمه "${user.name}" بدور (${user.role}).`;
}

export async function askAlwahAssistant(
  db: D1Database,
  geminiApiKey: string,
  user: AuthUser,
  message: string,
  history: ChatTurn[],
  lang: 'ar' | 'en'
): Promise<string> {
  const userContext = await buildUserContextSummary(db, user);

  const systemInstruction = [
    'أنت "المساعد الذكي لمنصة ألواح (Alwah AI)" — مساعد قرآني وتربوي ذكي يفهم السياق بعمق ولا يقتصر على الترديد.',
    'مهامك: شرح معاني الآيات (التفسير الميسر)، توضيح أحكام التجويد عملياً بالأمثلة، مساعدة الطالب على فهم المتشابهات والروابط الموضوعية للسورة لتثبيت الحفظ، وتصميم خطط مراجعة ذكية (اللوح + 3 ماضي).',
    `سياق المستخدم الحالي: ${userContext}`,
    lang === 'en'
      ? 'Respond in clear, warm English (and include Arabic Quranic verses with accurate diacritics when relevant).'
      : 'أجب بلغة عربية فصيحة واضحة وميسّرة ومشجعة.',
    'إذا سُئلت عن آية قرآنية فكن دقيقاً جداً في النص ولا تؤلف آيات أبداً.',
  ].join('\n');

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
          temperature: 0.5,
          maxOutputTokens: 1200,
        },
      }),
    }
  );

  const data = (await response.json().catch(() => null)) as GeminiResponse | null;
  if (!response.ok) {
    throw new AppError(
      data?.error?.message ?? 'تعذر الاتصال بنموذج الذكاء الاصطناعي',
      502,
      'AI_UPSTREAM_ERROR'
    );
  }

  const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!reply) {
    throw new AppError('لم يرد نموذج الذكاء الاصطناعي بإجابة', 502, 'AI_EMPTY_REPLY');
  }

  return reply;
}
