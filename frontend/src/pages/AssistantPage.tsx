import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, Check, Copy, RotateCcw, Send, Sparkles, User as UserIcon } from 'lucide-react';
import { Badge, Button, Card } from '../components/ui';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { useToast } from '../hooks/useToast';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { aiApi, type AiChatTurn, type AiMode } from '../services/ai.api';

const QUICK_PROMPTS_AR: Record<AiMode, string[]> = {
  qa: [
    'اشرح لي معنى سورة النبأ بإيجاز لتثبيت الحفظ',
    'ما الفرق بين الإدغام بغنة والإدغام بغير غنة مع أمثلة؟',
    'صمم لي خطة مراجعة (اللوح + 3 ماضي) يومية في 45 دقيقة',
    'كيف أبدأ تعليم طفلي القراءة الصحيحة من سورة الفاتحة؟',
  ],
  coach: [
    'ساعدني في حفظ سورة الملك من الآية 1 إلى 5',
    'اختبرني في سورة الإخلاص والفلق بطريقة التلميحات',
    'ما أفضل طريقة لتثبيت الصفحات الجديدة قبل النوم؟',
    'أريد خطة حفظ جزء عمّ في 30 يوماً',
  ],
  tafsir: [
    'تفسير وهدايات سورة العصر',
    'شرح مفردات سورة الفلق وأهم الفوائد الإيمانية',
    'ما سبب نزول سورة الكوثر إن ثبت؟',
    'تأملات تربوية في سورة الضحى',
  ],
  mutashabihat: [
    'ما المتشابهات المهمة في جزء عم؟',
    'فرّق لي بين مواضع المتشابهات في سورتي الكافرون والإخلاص',
    'كيف أضبط أواخر الآيات المتشابهة في سورة البقرة؟',
    'اعمل لي اختباراً سريعاً في المتشابهات',
  ],
  kids: [
    'احكِ لي قصة قصيرة وممتعة عن سورة الفيل للأطفال',
    'علّمني 5 كلمات عربية قرآنية سهلة مع معناها',
    'ما هي الحروف التي تُقلقل (قطب جد) بأسلوب لعب؟',
    'ما آداب تلاوة القرآن للطفل الصغير؟',
  ],
};

const QUICK_PROMPTS_EN: Record<AiMode, string[]> = {
  qa: [
    'Summarize Surah An-Naba to help me memorize it',
    'Explain Idgham with and without Ghunnah with examples',
    'Design a 45-minute daily Lawh + 3 Madi revision plan',
    'How can a non-native speaker start reading Arabic with Harakat?',
  ],
  coach: [
    'Coach me through Surah Al-Mulk verses 1–5 step by step',
    'Quiz me on Surah Al-Ikhlas using hints only',
    'Best method to keep new pages memorized without forgetting',
    'Create a 30-day Juz Amma memorization plan',
  ],
  tafsir: [
    'Tafsir and reflections on Surah Al-Asr',
    'Explain the vocabulary of Surah Al-Falaq with transliteration',
    'Lessons from Surah Ad-Duha for daily life',
    'Context and meaning of Surah Al-Kawthar',
  ],
  mutashabihat: [
    'What are key Mutashabihat in Juz Amma?',
    'Give me tips to avoid confusing similar verse endings',
    'Quiz me on similar Quranic verses',
    'How to link verses by context for strong recall',
  ],
  kids: [
    'Tell a short fun story about Surah Al-Fil for kids',
    'Teach me 5 easy Arabic Quran words with English meaning',
    'Explain Qalqalah letters (ق ط ب ج د) like a fun game',
    'Teach me simple Arabic greetings and vowels (Fatha, Kasra, Damma)',
  ],
};

const MODES: Array<{ id: AiMode; ar: string; en: string; descAr: string; descEn: string }> = [
  {
    id: 'qa',
    ar: 'مساعد علمي عام',
    en: 'General Q&A',
    descAr: 'للإجابة عن أسئلة القرآن والتجويد واللغة العربية وخطط المذاكرة.',
    descEn: 'Answers Quran, Tajweed, Arabic language, and study plan questions.',
  },
  {
    id: 'coach',
    ar: 'مدرّس الحفظ الذكي',
    en: 'Memorization Coach',
    descAr: 'يدرّبك خطوة بخطوة بالتلميحات والربط الذهني دون كشف الإجابة مباشرة.',
    descEn: 'Coaches step by step with mental cues and hints instead of spoiling answers.',
  },
  {
    id: 'tafsir',
    ar: 'التفسير والهدايات',
    en: 'Tafsir & Hidayat',
    descAr: 'يشرح المفردات والمعاني والهدايات والمصادر المعتمدة بأسلوب منظم.',
    descEn: 'Explains vocabulary, meaning, and verified reflections in a clean structure.',
  },
  {
    id: 'mutashabihat',
    ar: 'المتشابهات القرآنية',
    en: 'Mutashabihat',
    descAr: 'يوضح الفروق اللفظية الدقيقة وروابط التثبيت بين الآيات المتشابهة.',
    descEn: 'Highlights subtle differences and memory hooks across similar verses.',
  },
  {
    id: 'kids',
    ar: 'معلّم الأطفال والأعاجم',
    en: 'Kids & Non-Native Tutor',
    descAr: 'شرح مرح وبسيط مع التشكيل والنطق المبسّط (Transliteration) للمبتدئين.',
    descEn: 'Gentle, playful explanations with vowels and easy transliteration for beginners.',
  },
];

function SimpleFormattedText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1" />;
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <p key={i} className="leading-7">
            {parts.map((part, j) =>
              part.startsWith('**') && part.endsWith('**') ? (
                <strong key={j} className="font-extrabold text-[#065F46] dark:text-amber-200">
                  {part.slice(2, -2)}
                </strong>
              ) : (
                <span key={j}>{part}</span>
              )
            )}
          </p>
        );
      })}
    </div>
  );
}

export function AssistantPage() {
  const { lang, dict } = useThemeAndLang();
  const isAr = lang === 'ar';
  const { showToast } = useToast();

  const [messages, setMessages] = useState<AiChatTurn[]>([]);
  const [mode, setMode] = useState<AiMode>('qa');
  const [methods, setMethods] = useState<Array<{ id: number; name_ar: string; name_en: string }>>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [providerLabel, setProviderLabel] = useState<string>('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    aiApi
      .status()
      .then((res) => {
        if (res.has_gemini) setProviderLabel('Gemini AI');
        else if (res.has_workers_ai) setProviderLabel('Cloudflare Workers AI');
        else if (res.enabled) setProviderLabel('Alwah AI');
      })
      .catch(() => {});
    aiApi
      .getMethods()
      .then((res) => setMethods(res.methods))
      .catch(() => {});
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    const nextHistory: AiChatTurn[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      const res = await aiApi.chat({
        message: trimmed,
        lang,
        history: messages,
        mode,
      });
      setMessages([...nextHistory, { role: 'model', text: res.reply }]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : isAr ? 'تعذر الحصول على رد من المساعد' : 'Could not get a reply right now',
        'error'
      );
    } finally {
      setSending(false);
    }
  };

  const handleCopy = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1600);
    } catch {
      // ignore
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const activeModeObj = MODES.find((m) => m.id === mode) ?? MODES[0]!;
  const quickPrompts = isAr ? QUICK_PROMPTS_AR[mode] : QUICK_PROMPTS_EN[mode];

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#065F46] to-[#065F46] text-amber-300 flex items-center justify-center shadow-md">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {dict.aiTitle}
                </h1>
                {providerLabel && (
                  <Badge variant="emerald">
                    <Sparkles className="w-3 h-3 me-1 inline" />
                    {providerLabel}
                  </Badge>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{dict.aiSubtitle}</p>
            </div>
          </div>

          {messages.length > 0 && (
            <Button type="button" size="sm" variant="secondary" onClick={() => setMessages([])}>
              <RotateCcw className="w-3.5 h-3.5" />
              {isAr ? 'محادثة جديدة' : 'New Chat'}
            </Button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                mode === m.id
                  ? 'bg-gradient-to-l from-[#065F46] to-[#065F46] text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-emerald-500/60'
              }`}
            >
              {isAr ? m.ar : m.en}
            </button>
          ))}
        </div>

        <div className="px-3.5 py-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/60 text-xs text-emerald-900 dark:text-emerald-200 flex flex-wrap items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <span>{isAr ? activeModeObj.descAr : activeModeObj.descEn}</span>
        </div>

        {mode === 'coach' && methods.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="font-bold text-slate-500 dark:text-slate-400">
              {isAr ? 'طرق التدريب المفعّلة:' : 'Active Methods:'}
            </span>
            {methods.map((m) => (
              <span
                key={m.id}
                className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200 font-bold"
              >
                {isAr ? m.name_ar : m.name_en || m.name_ar}
              </span>
            ))}
          </div>
        )}

        <Card className="flex flex-col h-[64vh] min-h-[460px] overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center space-y-5 px-4">
                <div className="w-16 h-16 rounded-3xl bg-emerald-50 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-800 text-[#065F46] dark:text-emerald-400 flex items-center justify-center shadow-sm">
                  <Sparkles className="w-8 h-8" />
                </div>
                <div className="space-y-1 max-w-md">
                  <h2 className="font-bold text-lg text-slate-900 dark:text-white">
                    {isAr
                      ? 'كيف أساعدك في رحلة القرآن والعربية اليوم؟'
                      : 'How can I help with your Quran & Arabic journey today?'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isAr
                      ? 'اختر سؤالاً جاهزاً بالأسفل أو اكتب سؤالك — جميع المحادثات تُحفظ لمراجعة الإدارة العلمية وتطوير الجودة.'
                      : 'Pick a prompt below or ask your own question — conversations are logged to ensure academic accuracy.'}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-2xl">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="text-start text-xs font-medium p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 hover:border-[#065F46] dark:hover:border-emerald-500 transition cursor-pointer text-slate-700 dark:text-slate-200"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {m.role === 'model' && (
                    <div className="w-8 h-8 rounded-xl bg-[#065F46] text-amber-300 flex items-center justify-center shrink-0 mt-1">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}
                  <div
                    className={`max-w-[84%] rounded-2xl px-4 py-3 text-sm relative group ${
                      m.role === 'user'
                        ? 'bg-[#065F46] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700'
                    }`}
                  >
                    <SimpleFormattedText text={m.text} />
                    {m.role === 'model' && (
                      <button
                        type="button"
                        onClick={() => void handleCopy(m.text, idx)}
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-300 cursor-pointer"
                      >
                        {copiedIdx === idx ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedIdx === idx ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ' : 'Copy'}
                      </button>
                    )}
                  </div>
                  {m.role === 'user' && (
                    <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950 text-[#D97706] flex items-center justify-center shrink-0 mt-1">
                      <UserIcon className="w-4 h-4" />
                    </div>
                  )}
                </div>
              ))
            )}
            {sending && (
              <div className="flex gap-3 items-center text-xs text-slate-500 dark:text-slate-400">
                <div className="w-8 h-8 rounded-xl bg-[#065F46] text-amber-300 flex items-center justify-center">
                  <Bot className="w-4 h-4 animate-pulse" />
                </div>
                <span>{isAr ? 'جاري التفكير وإعداد الإجابة...' : 'Thinking...'}</span>
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={dict.aiPlaceholder}
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:border-[#065F46] focus:outline-none"
            />
            <Button type="submit" disabled={sending || !input.trim()}>
              <Send className="w-4 h-4" />
              <span>{dict.aiSend}</span>
            </Button>
          </form>
        </Card>
      </div>
    </DashboardLayout>
  );
}
