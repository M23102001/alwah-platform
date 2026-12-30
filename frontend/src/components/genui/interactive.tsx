import { useMemo, useState } from 'react';
import { Check, Send, Sparkles } from 'lucide-react';
import { TONE_CLASS, type ActionsNode, type CardsNode, type ChecklistNode, type FormNode, type GenUiProps } from './types';

export function Actions({ node, onAction }: { node: ActionsNode } & Pick<GenUiProps, 'onAction'>) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {node.items.map((item) => {
        const tone = TONE_CLASS[item.tone ?? 'emerald'];
        return (
          <button
            key={item.label}
            type="button"
            onClick={() => onAction({ kind: 'prompt', prompt: item.prompt })}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-bold ring-1 transition hover:-translate-y-0.5 ${tone.bg} ${tone.text} ${tone.ring}`}
          >
            <Sparkles className="h-2.5 w-2.5" />
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export function Cards({ node, onAction }: { node: CardsNode } & Pick<GenUiProps, 'onAction'>) {
  const gridClass =
    node.columns === 2
      ? 'sm:grid-cols-2'
      : node.columns === 4
        ? 'sm:grid-cols-2 lg:grid-cols-4'
        : 'sm:grid-cols-2 lg:grid-cols-3';
  return (
    <div className={`grid grid-cols-1 gap-2 ${gridClass}`}>
      {node.items.map((item) => (
        <div
          key={item.title}
          className="flex flex-col gap-1.5 rounded-2xl border border-slate-200/70 bg-white/80 p-3 transition hover:-translate-y-0.5 hover:border-emerald-300/70 hover:shadow-sm dark:border-white/10 dark:bg-white/5"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[12px] font-extrabold text-slate-800 dark:text-slate-100">{item.title}</span>
            {item.badge && (
              <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-700 ring-1 ring-emerald-200/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-500/20">
                {item.badge}
              </span>
            )}
          </div>
          {item.text && <p className="text-[11px] leading-5 text-slate-600 dark:text-slate-300">{item.text}</p>}
          {item.actions && item.actions.length > 0 && (
            <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
              {item.actions.map((action) => (
                <button
                  key={action.label}
                  type="button"
                  onClick={() => onAction({ kind: 'prompt', prompt: action.prompt })}
                  className="rounded-lg border border-emerald-200/80 px-2 py-0.5 text-[10px] font-bold text-emerald-700 transition hover:bg-emerald-50 dark:border-emerald-500/25 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
                >
                  {action.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function Checklist({ node, onAction, isAr }: { node: ChecklistNode } & Pick<GenUiProps, 'onAction' | 'isAr'>) {
  const [done, setDone] = useState<Set<string>>(
    () => new Set(node.items.filter((item) => item.done).map((item) => item.id))
  );
  const [sent, setSent] = useState(false);

  const progress = Math.round((done.size / Math.max(node.items.length, 1)) * 100);

  const toggle = (id: string) => {
    setDone((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setSent(false);
  };

  const send = () => {
    onAction({
      kind: 'state',
      nodeId: node.id,
      nodeType: 'checklist',
      payload: {
        title: node.title ?? '',
        completed: [...done],
        total: node.items.length,
        percent: progress,
        remaining: node.items.filter((item) => !done.has(item.id)).map((item) => item.label),
      },
    });
    setSent(true);
  };

  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white/85 p-3.5 dark:border-white/10 dark:bg-white/5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[12px] font-extrabold text-slate-700 dark:text-slate-200">
          {node.title ?? (isAr ? 'قائمة المهام' : 'Checklist')}
        </span>
        <span className="tabular-nums text-[10.5px] font-extrabold text-emerald-700 dark:text-emerald-300">
          {done.size}/{node.items.length} · {progress}%
        </span>
      </div>
      <span className="mb-2.5 block h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
        <span className="block h-full rounded-full bg-emerald-500 transition-[width] duration-300" style={{ width: `${progress}%` }} />
      </span>
      <ul className="space-y-1">
        {node.items.map((item) => {
          const checked = done.has(item.id);
          return (
            <li key={item.id}>
              <label className="flex cursor-pointer items-start gap-2 rounded-lg px-1.5 py-1 transition hover:bg-emerald-50/60 dark:hover:bg-emerald-950/30">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(item.id)}
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-emerald-600"
                />
                <span
                  className={`text-[11.5px] leading-5 ${
                    checked ? 'text-slate-400 line-through dark:text-slate-500' : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {item.label}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={send}
        disabled={done.size === 0}
        className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/90 px-2.5 py-1 text-[10.5px] font-extrabold text-white transition hover:bg-emerald-700 disabled:opacity-40"
      >
        {sent ? <Check className="h-3 w-3" /> : <Send className="h-3 w-3" />}
        {sent ? (isAr ? 'تم إرسال التقدّم' : 'Progress sent') : isAr ? 'أبلغ الوكيل بالتقدّم' : 'Send progress to the agent'}
      </button>
    </div>
  );
}

export function Form({ node, onAction, isAr }: { node: FormNode } & Pick<GenUiProps, 'onAction' | 'isAr'>) {
  const initial = useMemo(() => {
    const values: Record<string, string> = {};
    for (const field of node.fields) values[field.id] = field.type === 'checkbox' ? '' : '';
    return values;
  }, [node.fields]);
  const [values, setValues] = useState<Record<string, string>>(initial);
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);

  const update = (id: string, value: string) => {
    setValues((current) => ({ ...current, [id]: value }));
    setErrors((current) => ({ ...current, [id]: false }));
  };

  const submit = () => {
    const nextErrors: Record<string, boolean> = {};
    for (const field of node.fields) {
      if (field.required && !values[field.id]?.trim()) nextErrors[field.id] = true;
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    onAction({ kind: 'state', nodeId: node.id, nodeType: 'form', payload: { ...values } });
    setSubmitted(true);
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-white/80 px-2.5 py-1.5 text-[11.5px] text-slate-800 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/15 dark:border-white/10 dark:bg-white/5 dark:text-slate-100';

  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white/85 p-3.5 dark:border-white/10 dark:bg-white/5">
      {node.title && <div className="text-[12px] font-extrabold text-slate-800 dark:text-slate-100">{node.title}</div>}
      {node.description && <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{node.description}</p>}
      <div className="mt-2.5 space-y-2">
        {node.fields.map((field) => (
          <label key={field.id} className="block">
            <span className="mb-1 block text-[10.5px] font-extrabold text-slate-600 dark:text-slate-300">
              {field.label}
              {field.required && <span className="text-rose-500"> *</span>}
            </span>
            {field.type === 'textarea' ? (
              <textarea
                rows={3}
                value={values[field.id] ?? ''}
                placeholder={field.placeholder}
                onChange={(event) => update(field.id, event.target.value)}
                className={inputClass}
              />
            ) : field.type === 'select' ? (
              <select
                value={values[field.id] ?? ''}
                onChange={(event) => update(field.id, event.target.value)}
                className={inputClass}
              >
                <option value="">{isAr ? 'اختر…' : 'Select…'}</option>
                {(field.options ?? []).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : field.type === 'checkbox' ? (
              <input
                type="checkbox"
                checked={values[field.id] === 'on'}
                onChange={(event) => update(field.id, event.target.checked ? 'on' : '')}
                className="h-3.5 w-3.5 accent-emerald-600"
              />
            ) : (
              <input
                type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
                value={values[field.id] ?? ''}
                placeholder={field.placeholder}
                onChange={(event) => update(field.id, event.target.value)}
                className={inputClass}
              />
            )}
            {errors[field.id] && (
              <span className="mt-0.5 block text-[10px] font-bold text-rose-600 dark:text-rose-400">
                {isAr ? 'هذا الحقل مطلوب' : 'This field is required'}
              </span>
            )}
          </label>
        ))}
      </div>
      <button
        type="button"
        onClick={submit}
        disabled={submitted}
        className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/90 px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-emerald-700 disabled:opacity-50"
      >
        {submitted ? <Check className="h-3 w-3" /> : <Send className="h-3 w-3" />}
        {submitted ? (isAr ? 'تم الإرسال' : 'Submitted') : node.submitLabel}
      </button>
    </div>
  );
}
