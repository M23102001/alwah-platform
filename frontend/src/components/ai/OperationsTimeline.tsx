import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarCheck,
  Check,
  ChevronDown,
  Copy,
  FileText,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Library,
  ListChecks,
  Loader2,
  Quote,
  Target,
  Timer,
  Users,
  UserSearch,
  Wallet,
} from 'lucide-react';
import type { AgentOperation } from '../../services/ai.api';

function formatDuration(ms: number, lang: 'ar' | 'en'): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)}${lang === 'ar' ? ' ث' : 's'}`;
  return `${Math.round(ms)}${lang === 'ar' ? ' م.ث' : 'ms'}`;
}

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

function useElapsed(active: boolean): number {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (!active) {
      setMs(0);
      return;
    }
    const started = Date.now();
    const timer = setInterval(() => setMs(Date.now() - started), 120);
    return () => clearInterval(timer);
  }, [active]);
  return ms;
}

function Stage({
  operation,
  index,
  active,
  lang,
}: {
  operation: AgentOperation;
  index: number;
  active: boolean;
  lang: 'ar' | 'en';
}) {
  const isAr = lang === 'ar';
  const [openOutput, setOpenOutput] = useState(false);
  const [copied, setCopied] = useState(false);
  const liveMs = useElapsed(active);
  const Icon = ICONS[operation.icon ?? ''] ?? ListChecks;
  const duration = active ? liveMs : operation.durationMs ?? 0;

  return (
    <li
      data-agent-step={operation.status}
      className={`alwah-fade-up rounded-xl border px-2.5 py-2 transition ${
        active
          ? 'border-emerald-300/80 bg-emerald-50/70 shadow-sm dark:border-emerald-500/30 dark:bg-emerald-900/25'
          : operation.status === 'error'
          ? 'border-rose-200/70 bg-rose-50/50 dark:border-rose-500/25 dark:bg-rose-950/20'
          : 'border-transparent bg-transparent'
      }`}
    >
      <div className="flex items-start gap-2">
        <span
          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border text-[10px] font-extrabold ${
            active
              ? 'border-emerald-400 bg-white text-emerald-600 dark:bg-emerald-950 dark:text-emerald-300'
              : operation.status === 'error'
              ? 'border-rose-300 bg-white text-rose-600 dark:bg-rose-950 dark:text-rose-300'
              : 'border-slate-200 bg-white/70 text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
          }`}
        >
          {active ? (
            <Loader2 className="h-3.5 w-3.5 alwah-spin" />
          ) : operation.status === 'error' ? (
            <AlertTriangle className="h-3 w-3" />
          ) : (
            <Icon className="h-3 w-3" />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="text-[11.5px] font-extrabold text-slate-500 dark:text-slate-400">{index}.</span>
            <span className="text-[12.5px] font-bold text-slate-800 dark:text-slate-100">{operation.title}</span>
            {active ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/10 px-1.5 py-0.5 text-[9.5px] font-extrabold text-emerald-700 dark:text-emerald-300">
                <Loader2 className="h-2.5 w-2.5 alwah-spin" />
                {isAr ? 'جارٍ التنفيذ' : 'Running'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-0.5 text-[9.5px] font-extrabold text-emerald-700 dark:text-emerald-300">
                <Check className="h-2.5 w-2.5" />
                {isAr ? 'تم' : 'Done'}
              </span>
            )}
            {duration > 0 && (
              <span className="inline-flex items-center gap-0.5 text-[9.5px] text-slate-400">
                <Timer className="h-2.5 w-2.5" />
                {duration >= 1000 ? `${(duration / 1000).toFixed(1)}s` : `${Math.round(duration)}ms`}
              </span>
            )}
            {operation.output && (
              <button
                type="button"
                onClick={() => setOpenOutput((value) => !value)}
                className="inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-[9.5px] font-extrabold text-emerald-700 transition hover:bg-emerald-100/70 dark:text-emerald-300 dark:hover:bg-emerald-900/40"
              >
                {isAr ? 'النتيجة' : 'Output'}
                <ChevronDown className={`h-2.5 w-2.5 transition ${openOutput ? 'rotate-180' : ''}`} />
              </button>
            )}
          </div>

          {operation.detail && (
            <p
              className={`mt-1 text-[11.5px] leading-5 ${
                active ? 'alwah-typing-text text-emerald-800 dark:text-emerald-200' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {operation.detail}
            </p>
          )}

          {operation.preview && operation.preview.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {operation.preview.map((row) => (
                <span
                  key={`${operation.id}-${row.label}`}
                  className="rounded-md border border-slate-200/70 bg-white/70 px-1.5 py-0.5 text-[10px] text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                >
                  <span className="font-bold text-slate-800 dark:text-slate-100">{row.value}</span>
                  <span className="mx-1 text-slate-400">·</span>
                  {row.label}
                </span>
              ))}
            </div>
          )}

          {active && (
            <div className="mt-1.5 h-0.5 w-full overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-900/50">
              <div className="alwah-shimmer h-full w-full bg-emerald-500/70" />
            </div>
          )}

          {openOutput && operation.output && (
            <div className="alwah-fade-in mt-2 overflow-hidden rounded-lg border border-slate-200/80 dark:border-white/10">
              <div className="flex items-center justify-between border-b border-slate-200/80 bg-slate-50/80 px-2 py-0.5 dark:border-white/10 dark:bg-white/5">
                <span className="text-[9.5px] font-extrabold text-slate-500 dark:text-slate-400">
                  {isAr ? 'نتيجة الأداة' : 'Tool output'}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(operation.output ?? '');
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1400);
                    } catch {
                      // clipboard blocked
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-[9.5px] font-bold text-slate-500 hover:bg-white dark:hover:bg-white/10"
                >
                  {copied ? <Check className="h-2.5 w-2.5" /> : <Copy className="h-2.5 w-2.5" />}
                  {copied ? (isAr ? 'تم' : 'Copied') : isAr ? 'نسخ' : 'Copy'}
                </button>
              </div>
              <pre
                dir="auto"
                className="alwah-agent-scroll max-h-44 overflow-auto bg-white/70 p-2 text-[10.5px] leading-4 text-slate-600 dark:bg-[#06100c] dark:text-slate-300"
              >
                {operation.output}
              </pre>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

export function OperationsTimeline({
  operations,
  plan,
  running,
  lang,
}: {
  operations: AgentOperation[];
  plan: string[];
  running: boolean;
  lang: 'ar' | 'en';
}) {
  const isAr = lang === 'ar';
  const [open, setOpen] = useState(true);
  const autoClosed = useRef(false);

  const doneCount = operations.filter((operation) => operation.status === 'done').length;
  const errorCount = operations.filter((operation) => operation.status === 'error').length;
  const totalMs = useMemo(() => operations.reduce((sum, op) => sum + (op.durationMs ?? 0), 0), [operations]);
  const progress = operations.length > 0 ? Math.round((doneCount / operations.length) * 100) : 0;

  useEffect(() => {
    if (running) {
      autoClosed.current = false;
      setOpen(true);
      return;
    }
    if (operations.length === 0 || autoClosed.current) return;
    const timer = setTimeout(() => {
      autoClosed.current = true;
      setOpen(false);
    }, 1200);
    return () => clearTimeout(timer);
  }, [running, operations.length]);

  if (operations.length === 0 && plan.length === 0) return null;

  const currentIndex = operations.findIndex((operation) => operation.status === 'running');
  const current = currentIndex >= 0 ? operations[currentIndex] : undefined;
  const finished = operations.filter((operation) => operation.status !== 'running');

  return (
    <div className="alwah-fade-up mb-2.5 overflow-hidden rounded-xl border border-emerald-200/60 bg-white/60 backdrop-blur-sm dark:border-emerald-500/15 dark:bg-emerald-950/15">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-start transition hover:bg-emerald-50/50 dark:hover:bg-emerald-900/15"
      >
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-lg ${
            running
              ? 'bg-emerald-600 text-white alwah-glow'
              : errorCount > 0
              ? 'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300'
              : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
          }`}
        >
          {running ? <Loader2 className="h-3 w-3 alwah-spin" /> : <Check className="h-3 w-3" />}
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11.5px] font-extrabold text-slate-700 dark:text-emerald-100">
            {running
              ? current
                ? isAr
                  ? `المرحلة ${currentIndex + 1} من ${operations.length}: ${current.title}`
                  : `Stage ${currentIndex + 1} of ${operations.length}: ${current.title}`
                : isAr
                ? 'الوكيل يجهّز الخطوات…'
                : 'Preparing steps…'
              : isAr
              ? `تم تنفيذ ${operations.length} عملية${totalMs > 0 ? ` في ${formatDuration(totalMs, 'ar')}` : ''}`
              : `${operations.length} operation${operations.length === 1 ? '' : 's'}${totalMs > 0 ? ` in ${formatDuration(totalMs, 'en')}` : ''}`}
          </span>
        </span>

        <span className="hidden w-14 shrink-0 items-center gap-1 sm:flex">
          <span className="h-1 flex-1 overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-900/50">
            <span
              className="block h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </span>
          <span className="text-[9px] font-extrabold text-emerald-700 dark:text-emerald-300">{progress}%</span>
        </span>

        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="border-t border-emerald-200/50 px-2.5 py-2 dark:border-emerald-500/15">
          {plan.length > 0 && (
            <div className="mb-2 flex flex-wrap items-center gap-1">
              <span className="text-[9.5px] font-extrabold uppercase tracking-wide text-emerald-700/70 dark:text-emerald-300/70">
                {isAr ? 'الخطة' : 'Plan'}
              </span>
              {plan.map((step, index) => (
                <span
                  key={`${step}-${index}`}
                  className={`rounded-full border px-2 py-0.5 text-[9.5px] font-bold transition ${
                    running && current && step === current.title
                      ? 'border-emerald-400 bg-emerald-600 text-white'
                      : 'border-emerald-200/70 bg-emerald-50/70 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-900/30 dark:text-emerald-200'
                  }`}
                >
                  {index + 1}. {step}
                </span>
              ))}
            </div>
          )}

          <ol className="space-y-1">
            {(running && current ? [current] : finished).map((operation) => (
              <Stage
                key={operation.id}
                operation={operation}
                index={operations.indexOf(operation) + 1}
                active={operation.status === 'running'}
                lang={lang}
              />
            ))}
          </ol>

          {running && finished.length > 0 && (
            <div className="mt-1.5 space-y-1">
              <p className="alwah-typing-text rounded-lg bg-emerald-50/70 px-2 py-1 text-[10.5px] leading-5 text-emerald-800 dark:bg-emerald-900/25 dark:text-emerald-200">
                <Check className="me-1 inline h-2.5 w-2.5" />
                {finished[finished.length - 1]?.detail ?? finished[finished.length - 1]?.title}
              </p>
              <p className="flex items-center gap-1 text-[10px] text-slate-400">
                <Check className="h-2.5 w-2.5 text-emerald-500" />
                {isAr
                  ? `تم إنجاز ${finished.length} مرحلة — أُكمل ${operations.length - finished.length} متبقية`
                  : `${finished.length} stages done — ${operations.length - finished.length} left`}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
