import { useMemo } from 'react';
import { TONE_CLASS, type BarNode, type DonutNode, type GenUiTone, type LineNode } from './types';

const FALLBACK_TONES: GenUiTone[] = ['emerald', 'sky', 'amber', 'rose', 'slate'];

const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });

function compact(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${numberFormat.format(Math.round(value / 100_000) / 10)}M`;
  if (abs >= 10_000) return `${numberFormat.format(Math.round(value / 100) / 10)}K`;
  return numberFormat.format(value);
}

function toneAt(index: number, explicit?: GenUiTone): GenUiTone {
  return explicit ?? FALLBACK_TONES[index % FALLBACK_TONES.length] ?? 'emerald';
}

/** Horizontal bars: readable with Arabic labels and long category names. */
export function BarChart({ node }: { node: BarNode }) {
  const max = Math.max(...node.data.map((item) => Math.abs(item.value)), 1);
  return (
    <figure className="rounded-2xl border border-slate-200/70 bg-white/80 p-3.5 dark:border-white/10 dark:bg-white/5">
      {node.title && (
        <figcaption className="mb-3 flex items-baseline justify-between gap-2">
          <span className="text-[12px] font-extrabold text-slate-700 dark:text-slate-200">{node.title}</span>
          {node.unit && <span className="text-[10px] font-bold text-slate-400">{node.unit}</span>}
        </figcaption>
      )}
      <div className="space-y-2.5">
        {node.data.map((item, index) => {
          const tone = toneAt(index, item.tone);
          const width = Math.max((Math.abs(item.value) / max) * 100, 2);
          return (
            <div key={`${item.label}-${index}`} className="grid grid-cols-[minmax(64px,32%)_1fr_auto] items-center gap-2">
              <span className="truncate text-[11px] font-bold text-slate-600 dark:text-slate-300" title={item.label}>
                {item.label}
              </span>
              <span className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                <span
                  className="block h-full rounded-full transition-[width] duration-500"
                  style={{ width: `${width}%`, backgroundColor: TONE_CLASS[tone].solid }}
                />
              </span>
              <span className="tabular-nums text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
                {compact(item.value)}
              </span>
            </div>
          );
        })}
      </div>
    </figure>
  );
}

export function DonutChart({ node }: { node: DonutNode }) {
  const total = node.data.reduce((sum, item) => sum + Math.max(item.value, 0), 0);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const segments = node.data.map((item, index) => {
    const share = total > 0 ? Math.max(item.value, 0) / total : 0;
    const length = share * circumference;
    const segment = {
      key: `${item.label}-${index}`,
      color: TONE_CLASS[toneAt(index, item.tone)].solid,
      dash: `${length} ${circumference - length}`,
      offset: -offset,
      share,
      label: item.label,
      value: item.value,
    };
    offset += length;
    return segment;
  });

  return (
    <figure className="rounded-2xl border border-slate-200/70 bg-white/80 p-3.5 dark:border-white/10 dark:bg-white/5">
      {node.title && (
        <figcaption className="mb-2 text-[12px] font-extrabold text-slate-700 dark:text-slate-200">{node.title}</figcaption>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative h-[104px] w-[104px] shrink-0">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" role="img" aria-label={node.title ?? 'chart'}>
            <circle cx="50" cy="50" r={radius} fill="none" stroke="currentColor" strokeWidth="12" className="text-slate-100 dark:text-white/10" />
            {total > 0 &&
              segments.map((segment) => (
                <circle
                  key={segment.key}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={segment.color}
                  strokeWidth="12"
                  strokeLinecap="butt"
                  strokeDasharray={segment.dash}
                  strokeDashoffset={segment.offset}
                />
              ))}
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-[15px] font-extrabold text-slate-800 dark:text-slate-100">
            {node.center ?? compact(total)}
          </span>
        </div>
        <ul className="min-w-[120px] flex-1 space-y-1.5">
          {segments.map((segment) => (
            <li key={segment.key} className="flex items-center justify-between gap-2 text-[11px]">
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: segment.color }} />
                <span className="truncate font-bold text-slate-600 dark:text-slate-300">{segment.label}</span>
              </span>
              <span className="tabular-nums font-extrabold text-slate-700 dark:text-slate-200">
                {compact(segment.value)} · {Math.round(segment.share * 100)}%
              </span>
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}

export function LineChart({ node }: { node: LineNode }) {
  const geometry = useMemo(() => {
    const allPoints = node.series.flatMap((serie) => serie.points.map((point) => point.y));
    const max = Math.max(...allPoints, 1);
    const min = Math.min(...allPoints, 0);
    const span = max - min || 1;
    const width = 100;
    const height = 40;
    const longest = Math.max(...node.series.map((serie) => serie.points.length), 2);

    const lines = node.series.map((serie) => {
      const step = longest > 1 ? width / (longest - 1) : width;
      return serie.points
        .map((point, index) => {
          const x = index * step;
          const y = height - ((point.y - min) / span) * height;
          return `${x.toFixed(2)},${y.toFixed(2)}`;
        })
        .join(' ');
    });

    return { lines, max, min, width, height };
  }, [node.series]);

  return (
    <figure className="rounded-2xl border border-slate-200/70 bg-white/80 p-3.5 dark:border-white/10 dark:bg-white/5">
      {node.title && (
        <figcaption className="mb-2 flex items-baseline justify-between gap-2">
          <span className="text-[12px] font-extrabold text-slate-700 dark:text-slate-200">{node.title}</span>
          {node.unit && <span className="text-[10px] font-bold text-slate-400">{node.unit}</span>}
        </figcaption>
      )}
      <svg viewBox={`0 0 ${geometry.width} ${geometry.height}`} className="h-28 w-full" preserveAspectRatio="none" role="img" aria-label={node.title ?? 'line chart'}>
        {[0, 0.5, 1].map((ratio) => (
          <line
            key={ratio}
            x1="0"
            x2={geometry.width}
            y1={geometry.height * ratio}
            y2={geometry.height * ratio}
            stroke="currentColor"
            strokeWidth="0.3"
            className="text-slate-200 dark:text-white/10"
          />
        ))}
        {geometry.lines.map((points, index) => (
          <polyline
            key={index}
            points={points}
            fill="none"
            stroke={TONE_CLASS[toneAt(index)].solid}
            strokeWidth="1.4"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <div className="mt-1.5 flex flex-wrap items-center gap-3">
        {node.series.map((serie, index) => (
          <span key={serie.name} className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-400">
            <span className="h-1.5 w-3 rounded-full" style={{ backgroundColor: TONE_CLASS[toneAt(index)].solid }} />
            {serie.name}
          </span>
        ))}
        <span className="ms-auto text-[10px] font-bold text-slate-400">
          {compact(geometry.min)} → {compact(geometry.max)}
        </span>
      </div>
    </figure>
  );
}
