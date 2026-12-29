import { useState } from 'react';
import { BookOpenCheck, CheckCircle2, HelpCircle, MessageCircle, Send, ShieldCheck } from 'lucide-react';
import { Button, Card } from '../components/ui';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { portalApi } from '../services/portal.api';

export function HelpPage() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSending(true);
    setSent(false);
    try {
      await portalApi.sendHelpMessage(message.trim());
      setMessage('');
      setSent(true);
    } finally {
      setSending(false);
    }
  };

  const loggingGuide = [
    {
      arTitle: 'تسجيل الدخول والخروج وإعادة كلمة المرور',
      enTitle: 'Login, Logout & Password Reset',
      arDesc:
        'تُسجَّل عمليات الدخول الناجحة والتسجيل الجديد والخروج وطلبات إعادة تعيين كلمة المرور تلقائياً في سجل التدقيق الأمني (audit_logs) مع التاريخ ونوع العملية، وتصل إشعارات طلبات الاستعادة للإدارة.',
      enDesc:
        'Successful logins, new student registrations, logouts, and password reset requests are automatically recorded in the audit log with timestamp and action type, and admins receive reset alerts.',
    },
    {
      arTitle: 'أكواد الطلاب وربط أولياء الأمور',
      enTitle: 'Student Codes & Parent Linking',
      arDesc:
        'يُمنح كل طالب كوداً فريداً (ALW-...) يُستخدم لمتابعة الطالب أو ربطه بحساب ولي الأمر بأمان مع حماية ضد التكرار ومحاولات التخمين.',
      enDesc:
        'Each student gets a unique code (ALW-...) used to link parent accounts securely with rate limiting.',
    },
    {
      arTitle: 'التسميع اليومي وتقارير الحصص',
      enTitle: 'Daily Recitations & Class Reports',
      arDesc:
        'يُحفَظ كل تسميع (اللوح الجديد، 3 ماضي، التكليف القادم، الدرجة، الأخطاء، الملاحظات) في جدول التسميعات اليومية ويظهر فوراً في تقارير الحصص ولوحة ولي الأمر.',
      enDesc:
        'Every recitation (new Lawh, 3 Madi reviews, next target, grade, errors, notes) is saved to daily recitations and immediately appears in Class Reports and the Parent Portal.',
    },
    {
      arTitle: 'الحلقات المباشرة والسبورة والألعاب',
      enTitle: 'Live Sessions, Whiteboard & Games',
      arDesc:
        'تعمل الغرف المباشرة عبر WebSocket (Durable Objects) وخدمة Cloudflare Calls SFU بزمن استجابة منخفض جداً ودون إرهاق قاعدة البيانات، مع حفظ حالة السبورة ومشاركة الشاشة والألعاب أثناء الحلقة.',
      enDesc:
        'Live rooms use Durable Object WebSockets and Cloudflare Calls SFU for ultra-low latency without hammering the database, keeping whiteboard, screen share, and games synced in-room.',
    },
    {
      arTitle: 'سجل المساعد الذكي (AI) والمالية',
      enTitle: 'AI Assistant Logs & Finances',
      arDesc:
        'تُوثَّق استفسارات المساعد الذكي ومزود الإجابة ومصادرها لتحسين الجودة العلمية، وتُسجَّل المدفوعات والمصروفات والرواتب بسجلات مرتبطة بالحسابات والصلاحيات.',
      enDesc:
        'AI assistant chats record the mode, provider, and cited sources for quality review. Payments, expenses, and salaries are tracked with role-based permissions.',
    },
  ];

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#065F46]/10 text-[#065F46] dark:bg-amber-400/15 dark:text-amber-300 flex items-center justify-center mx-auto">
            <HelpCircle className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {isAr ? 'مركز المساعدة وشرح نظام المنصة' : 'Help Center & Platform Guide'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {isAr
              ? 'أرسل استفسارك لإدارة الأكاديمية أو تعرّف على كيفية تسجيل وحفظ كل البيانات داخل منصة ألواح'
              : 'Send your inquiry to Academy support or learn how data and activity are logged across Alwah'}
          </p>
        </div>

        <Card className="p-6 space-y-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                {isAr ? 'رسالتك للدعم الفني / الإدارة' : 'Message'}
              </label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={
                  isAr
                    ? 'اكتب مشكلتك أو طلبك هنا بالتفصيل...'
                    : 'Write your question or request in detail...'
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#065F46]"
              />
            </div>

            {sent && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isAr
                    ? 'تم إرسال رسالتك بنجاح للإدارة وسنتواصل معك قريباً'
                    : 'Message sent to support! We will respond shortly.'}
                </span>
              </div>
            )}

            <Button type="submit" disabled={sending || !message.trim()} className="w-full">
              <Send className="w-4 h-4" />
              <span>{sending ? (isAr ? 'جاري الإرسال...' : 'Sending...') : isAr ? 'إرسال الرسالة' : 'SEND MESSAGE'}</span>
            </Button>
          </form>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-center space-y-3">
            <div className="text-xs text-slate-500">
              {isAr ? 'أو تواصل معنا عبر الواتساب مباشرة:' : 'Or contact us via WhatsApp'}
            </div>
            <a
              href="https://wa.me/201033038203"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 w-full rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white font-extrabold text-sm py-3 transition shadow-sm"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{isAr ? 'تواصل عبر واتساب' : 'WHATSAPP SUPPORT'}</span>
            </a>
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-base text-slate-900 dark:text-white">
                {isAr ? 'كيف يتم تسجيل وحفظ العمليات في المنصة؟' : 'How Everything Is Recorded & Audited'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isAr
                  ? 'شرح واضح ومختصر لكل سجل لضمان الشفافية وسهولة المتابعة'
                  : 'A transparent overview of platform activity logs and data records'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {loggingGuide.map((item, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/70 space-y-1.5"
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#065F46] dark:text-amber-300">
                  <BookOpenCheck className="w-4 h-4 shrink-0" />
                  <span>{isAr ? item.arTitle : item.enTitle}</span>
                </div>
                <p className="text-xs leading-6 text-slate-600 dark:text-slate-300">
                  {isAr ? item.arDesc : item.enDesc}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </DashboardLayout>
  );
}
