import { BookOpen, CalendarCheck, FileText, Image as ImageIcon, Layers, LayoutDashboard, Library, ListChecks, Quote, Target, Users, UserSearch, Wallet, X } from 'lucide-react';
import type { AgentToolInfo } from '../../services/ai.api';

const ICONS: Record<string, typeof Users> = {
  users: Users,
  'layout-dashboard': LayoutDashboard,
  'user-search': UserSearch,
  'calendar-check': CalendarCheck,
  wallet: Wallet,
  layers: Layers,
  book: BookOpen,
  quote: Quote,
  library: Library,
  target: Target,
  image: ImageIcon,
  file: FileText,
};

export function ToolsDrawer({
  open,
  onClose,
  tools,
  isAr,
  onRun,
}: {
  open: boolean;
  onClose: () => void;
  tools: AgentToolInfo[];
  isAr: boolean;
  onRun: (prompt: string) => void;
}) {
  if (!open) return null;

  const prompts: Record<string, { ar: string; en: string }> = {
    academy_overview: { ar: 'ملخص تشغيلي كامل للأكاديمية اليوم', en: 'Full operating summary for the academy today' },
    list_students: { ar: 'اعرض قائمة الطلاب النشطين', en: 'List active students' },
    student_report: { ar: 'تقرير شامل عن الطالب يوسف أحمد', en: 'Full report for student Youssef Ahmed' },
    attendance_today: { ar: 'من حضر اليوم ومن غاب؟', en: 'Who attended today?' },
    finance_summary: { ar: 'راجع مالية الشهر', en: 'Review this month finances' },
    classes_overview: { ar: 'اعرض الحلقات والمعلمين', en: 'Show circles and teachers' },
    surah_info: { ar: 'معلومات سورة الملك', en: 'Info about Surah Al-Mulk' },
    ayah_lookup: { ar: 'استخرج آيات سورة العصر', en: 'Extract verses of Surah Al-Asr' },
    knowledge_search: { ar: 'ابحث في المكتبة عن أحكام التجويد', en: 'Search the library for tajweed rules' },
    memorization_plan: { ar: 'خطة حفظ لسورة الملك 5 آيات يومياً', en: 'Memorization plan for Al-Mulk, 5 verses/day' },
  };

  return (
    <div className="fixed inset-0 z-[60] flex justify-start">
      <div className="alwah-fade-in absolute inset-0 bg-slate-950/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className="alwah-pop relative flex h-full w-full max-w-sm flex-col border-e border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0a1712]">
        <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3 dark:border-white/10">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
              <ListChecks className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[13px] font-extrabold text-slate-900 dark:text-white">
                {isAr ? 'أدوات الوكيل' : 'Agent tools'}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {isAr ? `${tools.length} أداة تنفّذ عمليات حقيقية` : `${tools.length} live operations`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
            aria-label="close tools"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="alwah-agent-scroll min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
          {tools.map((tool) => {
            const Icon = ICONS[tool.icon] ?? ListChecks;
            const prompt = prompts[tool.name];
            return (
              <button
                key={tool.name}
                type="button"
                onClick={() => {
                  if (prompt) onRun(isAr ? prompt.ar : prompt.en);
                  onClose();
                }}
                className="flex w-full items-start gap-2.5 rounded-2xl border border-slate-200/80 bg-white/70 p-3 text-start transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md dark:border-white/10 dark:bg-white/5"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[12.5px] font-extrabold text-slate-800 dark:text-slate-100">
                    {isAr ? tool.title_ar : tool.title_en}
                  </span>
                  <span className="mt-0.5 block text-[10.5px] leading-4 text-slate-500 dark:text-slate-400" dir="ltr">
                    {tool.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="border-t border-slate-200/80 px-4 py-2.5 text-[10px] text-slate-400 dark:border-white/10">
          {isAr ? 'اضغط أي أداة لتشغيلها فوراً على بيانات الأكاديمية.' : 'Tap any tool to run it on live academy data.'}
        </div>
      </div>
    </div>
  );
}
