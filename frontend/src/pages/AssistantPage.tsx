import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, Send, Sparkles, User as UserIcon } from 'lucide-react';
import { Button, Card } from '../components/ui';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { useToast } from '../hooks/useToast';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { aiApi, type AiChatTurn } from '../services/ai.api';

const QUICK_PROMPTS_AR = [
  'اشرح لي معنى سورة النبأ بإيجاز لتثبيت الحفظ',
  'ما الفرق بين الإدغام بغنة والإدغام بغير غنة مع أمثلة؟',
  'صمم لي خطة مراجعة (اللوح + 3 ماضي) يومية في 45 دقيقة',
  'ما هي المتشابهات المهمة في جزء عم؟',
];

const QUICK_PROMPTS_EN = [
  'Summarize the themes of Surah An-Naba to help me memorize it',
  'Explain Idgham with and without Ghunnah with Quranic examples',
  'Design a 45-minute daily Lawh + 3 Madi revision plan',
  'What are key Mutashabihat in Juz Amma?',
];

export function AssistantPage() {
  const { lang, dict } = useThemeAndLang();
  const { showToast } = useToast();

  const [messages, setMessages] = useState<AiChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [aiEnabled, setAiEnabled] = useState<boolean | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    aiApi
      .status()
      .then((res) => setAiEnabled(res.enabled))
      .catch(() => setAiEnabled(false));
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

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
      });
      setMessages([...nextHistory, { role: 'model', text: res.reply }]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'تعذر الحصول على رد من المساعد',
        'error'
      );
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const quickPrompts = lang === 'ar' ? QUICK_PROMPTS_AR : QUICK_PROMPTS_EN;

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#065F46] text-amber-300 flex items-center justify-center shadow-sm">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                {dict.aiTitle}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">{dict.aiSubtitle}</p>
            </div>
          </div>
        </div>

        {aiEnabled === false && (
          <Card className="p-4 border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-900 dark:text-amber-200">
            {lang === 'ar'
              ? 'ملاحظة للإدارة: لتفعيل المساعد الذكي، أضف GEMINI_API_KEY في أسرار Cloudflare Workers عبر: npx wrangler secret put GEMINI_API_KEY'
              : 'Admin note: To activate the AI Assistant, set GEMINI_API_KEY via: npx wrangler secret put GEMINI_API_KEY'}
          </Card>
        )}

        <Card className="flex flex-col h-[68vh] min-h-[460px] overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center space-y-5 px-4">
                <div className="w-16 h-16 rounded-3xl bg-emerald-50 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-800 text-[#065F46] dark:text-emerald-400 flex items-center justify-center">
                  <Sparkles className="w-8 h-8" />
                </div>
                <div className="space-y-1 max-w-md">
                  <h2 className="font-bold text-lg text-slate-900 dark:text-white">
                    {lang === 'ar'
                      ? 'كيف أساعدك في رحلة حفظ القرآن اليوم؟'
                      : 'How can I help with your Quran journey today?'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lang === 'ar'
                      ? 'أفهم سؤالك وسياق تقدمك في المنصة لأشرح لك التفسير والتجويد والمتشابهات.'
                      : 'I understand your questions and progress to help with Tafsir, Tajweed, and revision.'}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-2xl">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="text-start text-xs font-medium p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 hover:border-[#065F46] dark:hover:border-emerald-500 transition cursor-pointer text-slate-700 dark:text-slate-200"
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
                  className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {m.role === 'model' && (
                    <div className="w-8 h-8 rounded-xl bg-[#065F46] text-amber-300 flex items-center justify-center shrink-0 mt-1">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-7 whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[#065F46] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700'
                    }`}
                  >
                    {m.text}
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
              <div className="flex gap-3 items-center text-xs text-slate-500">
                <div className="w-8 h-8 rounded-xl bg-[#065F46] text-amber-300 flex items-center justify-center">
                  <Bot className="w-4 h-4 animate-pulse" />
                </div>
                <span>{lang === 'ar' ? 'جاري التفكير...' : 'Thinking...'}</span>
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
