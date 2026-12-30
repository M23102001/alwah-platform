import { useState } from 'react';
import { BarChart, DonutChart, LineChart } from './charts';
import { DataTable } from './DataTable';
import { Actions, Cards, Checklist, Form } from './interactive';
import { Carousel, FileCard, Flashcards, Flow, Gallery, MathExpression, Quiz } from './media';
import { TONE_CLASS, type GenUiNode, type GenUiProps } from './types';

const CALLOUT_ICON: Record<string, string> = {
  emerald: '✓',
  amber: '!',
  rose: '×',
  sky: 'i',
  slate: '•',
};

function Heading({ text, level }: { text: string; level?: number }) {
  const size = level === 2 ? 'text-[15px]' : level === 4 ? 'text-[12px]' : 'text-[13.5px]';
  return <h4 className={`${size} font-extrabold text-slate-800 dark:text-slate-100`}>{text}</h4>;
}

function Kpi({ node }: { node: Extract<GenUiNode, { type: 'kpi' }> }) {
  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      {node.items.map((item) => {
        const tone = TONE_CLASS[item.tone ?? 'emerald'];
        return (
          <div
            key={item.label}
            className={`rounded-2xl p-2.5 ring-1 ${tone.bg} ${tone.ring} transition hover:-translate-y-0.5`}
          >
            <div className="truncate text-[10px] font-extrabold text-slate-500 dark:text-slate-400">{item.label}</div>
            <div className={`mt-0.5 truncate text-[17px] font-extrabold tabular-nums ${tone.text}`}>{item.value}</div>
            {item.hint && <div className="truncate text-[9.5px] font-bold text-slate-400">{item.hint}</div>}
          </div>
        );
      })}
    </div>
  );
}

function Timeline({ node }: { node: Extract<GenUiNode, { type: 'timeline' }> }) {
  return (
    <ol className="relative space-y-2 border-s border-slate-200 ps-3.5 dark:border-white/10">
      {node.items.map((item, index) => {
        const tone = item.status === 'current' ? 'sky' : item.status === 'todo' ? 'slate' : 'emerald';
        return (
          <li key={`${item.title}-${index}`} className="relative">
            <span
              className="absolute -start-[19px] top-1 h-2 w-2 rounded-full ring-2 ring-white dark:ring-[#07120e]"
              style={{ backgroundColor: TONE_CLASS[tone].solid }}
            />
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-[11.5px] font-extrabold text-slate-700 dark:text-slate-200">{item.title}</span>
              {item.date && (
                <span className="tabular-nums text-[10px] font-bold text-slate-400" dir="ltr">
                  {item.date}
                </span>
              )}
            </div>
            {item.detail && <p className="text-[10.5px] leading-5 text-slate-500 dark:text-slate-400">{item.detail}</p>}
          </li>
        );
      })}
    </ol>
  );
}

function Progress({ node }: { node: Extract<GenUiNode, { type: 'progress' }> }) {
  return (
    <div className="space-y-2 rounded-2xl border border-slate-200/70 bg-white/80 p-3 dark:border-white/10 dark:bg-white/5">
      {node.items.map((item) => {
        const max = item.max && item.max > 0 ? item.max : 100;
        const percent = Math.min(100, Math.round((item.value / max) * 100));
        return (
          <div key={item.label}>
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <span className="text-[10.5px] font-extrabold text-slate-600 dark:text-slate-300">{item.label}</span>
              <span className="tabular-nums text-[10.5px] font-extrabold text-emerald-700 dark:text-emerald-300">
                {item.hint ?? `${percent}%`}
              </span>
            </div>
            <span className="block h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
              <span
                className="block h-full rounded-full bg-emerald-500 transition-[width] duration-500"
                style={{ width: `${percent}%` }}
              />
            </span>
          </div>
        );
      })}
    </div>
  );
}

function Callout({ node }: { node: Extract<GenUiNode, { type: 'callout' }> }) {
  const tone = TONE_CLASS[node.tone ?? 'emerald'];
  return (
    <div className={`flex gap-2 rounded-2xl p-2.5 ring-1 ${tone.bg} ${tone.ring}`}>
      <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-extrabold text-white`} style={{ backgroundColor: TONE_CLASS[node.tone ?? 'emerald'].solid }}>
        {CALLOUT_ICON[node.tone ?? 'emerald']}
      </span>
      <div className="min-w-0">
        {node.title && <div className={`text-[11.5px] font-extrabold ${tone.text}`}>{node.title}</div>}
        <p className="text-[11px] leading-5 text-slate-600 dark:text-slate-300">{node.text}</p>
      </div>
    </div>
  );
}

function Kv({ node }: { node: Extract<GenUiNode, { type: 'kv' }> }) {
  return (
    <dl className="grid grid-cols-1 gap-x-4 gap-y-1.5 rounded-2xl border border-slate-200/70 bg-white/80 p-3 sm:grid-cols-2 dark:border-white/10 dark:bg-white/5">
      {node.items.map((item) => (
        <div key={item.label} className="flex items-baseline justify-between gap-2 border-b border-dashed border-slate-100 pb-1 last:border-0 dark:border-white/5">
          <dt className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400">{item.label}</dt>
          <dd className="truncate text-[11px] font-extrabold text-slate-700 dark:text-slate-200">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Tabs({ node, onAction, isAr }: { node: Extract<GenUiNode, { type: 'tabs' }> } & Pick<GenUiProps, 'onAction' | 'isAr'>) {
  const [active, setActive] = useState(0);
  const current = node.tabs[Math.min(active, node.tabs.length - 1)] ?? node.tabs[0];
  return (
    <div>
      <div role="tablist" className="mb-2 flex flex-wrap gap-1">
        {node.tabs.map((tab, index) => (
          <button
            key={tab.label}
            role="tab"
            type="button"
            aria-selected={index === active}
            onClick={() => setActive(index)}
            className={`rounded-lg px-2 py-1 text-[10.5px] font-extrabold transition ${
              index === active
                ? 'bg-emerald-600/90 text-white'
                : 'text-slate-500 hover:bg-emerald-50 dark:text-slate-400 dark:hover:bg-white/5'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div className="space-y-2">
        {(current?.blocks ?? []).map((block, index) => (
          <GenUiNodeView key={index} node={block} onAction={onAction} isAr={isAr} />
        ))}
      </div>
    </div>
  );
}

export function GenUiNodeView({ node, onAction, isAr }: { node: GenUiNode } & GenUiProps) {
  switch (node.type) {
    case 'heading':
      return <Heading text={node.text} level={node.level} />;
    case 'text':
      return (
        <p className={`text-[11.5px] leading-6 ${node.muted ? 'text-slate-500 dark:text-slate-400' : 'text-slate-700 dark:text-slate-200'}`}>
          {node.text}
        </p>
      );
    case 'kpi':
      return <Kpi node={node} />;
    case 'bar':
      return <BarChart node={node} />;
    case 'donut':
      return <DonutChart node={node} />;
    case 'line':
      return <LineChart node={node} />;
    case 'table':
      return <DataTable node={node} isAr={isAr} />;
    case 'timeline':
      return <Timeline node={node} />;
    case 'progress':
      return <Progress node={node} />;
    case 'callout':
      return <Callout node={node} />;
    case 'kv':
      return <Kv node={node} />;
    case 'tabs':
      return <Tabs node={node} onAction={onAction} isAr={isAr} />;
    case 'checklist':
      return <Checklist node={node} onAction={onAction} isAr={isAr} />;
    case 'form':
      return <Form node={node} onAction={onAction} isAr={isAr} />;
    case 'actions':
      return <Actions node={node} onAction={onAction} />;
    case 'cards':
      return <Cards node={node} onAction={onAction} />;
    case 'carousel':
      return <Carousel node={node} isAr={isAr} />;
    case 'gallery':
      return <Gallery node={node} isAr={isAr} />;
    case 'flow':
      return <Flow node={node} isAr={isAr} />;
    case 'quiz':
      return <Quiz node={node} onAction={onAction} isAr={isAr} />;
    case 'flashcards':
      return <Flashcards node={node} isAr={isAr} />;
    case 'math':
      return (
        <div
          dir="ltr"
          className={`overflow-x-auto rounded-xl border border-slate-200/70 bg-white/80 px-3 py-2 text-slate-800 dark:border-white/10 dark:bg-white/5 dark:text-slate-100 ${
            node.display ? 'text-center text-[15px]' : 'inline-block text-[12.5px]'
          }`}
        >
          <MathExpression expression={node.expression} />
        </div>
      );
    case 'file':
      return <FileCard node={node} isAr={isAr} />;
    case 'code':
      return (
        <pre
          dir="ltr"
          className="overflow-x-auto rounded-2xl border border-slate-800/20 bg-slate-900/95 p-3 text-[11px] leading-5 text-emerald-100"
        >
          <code>{node.code}</code>
        </pre>
      );
    default:
      return null;
  }
}
