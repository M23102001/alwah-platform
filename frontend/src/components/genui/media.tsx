import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileAudio,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  Paperclip,
  RotateCcw,
  X,
} from 'lucide-react';
import { TONE_CLASS, type GenUiProps, type GenUiNode, type GenUiTone } from './types';

/* ----------------------------- carousel ----------------------------- */

function Carousel({ node, isAr }: { node: Extract<GenUiNode, { type: 'carousel' }> } & Pick<GenUiProps, 'isAr'>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const count = node.items.length;

  const go = (next: number) => {
    const bounded = Math.max(0, Math.min(count - 1, next));
    setIndex(bounded);
    const track = trackRef.current;
    const card = track?.children[bounded] as HTMLElement | undefined;
    card?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  };

  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white/70 p-2.5 dark:border-white/10 dark:bg-white/5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
          {node.label ?? (isAr ? 'بطاقات' : 'Cards')}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => go(index - 1)}
            disabled={index === 0}
            aria-label={isAr ? 'السابق' : 'Previous'}
            className="rounded-lg border border-slate-200 p-1 text-slate-500 transition hover:bg-slate-50 disabled:opacity-35 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
          >
            {isAr ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          </button>
          <span className="tabular-nums text-[10px] font-bold text-slate-400">
            {index + 1}/{count}
          </span>
          <button
            type="button"
            onClick={() => go(index + 1)}
            disabled={index === count - 1}
            aria-label={isAr ? 'التالي' : 'Next'}
            className="rounded-lg border border-slate-200 p-1 text-slate-500 transition hover:bg-slate-50 disabled:opacity-35 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5"
          >
            {isAr ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        className="alwah-genui-track flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1"
        onScroll={(event) => {
          const track = event.currentTarget;
          const cardWidth = (track.firstElementChild as HTMLElement | null)?.offsetWidth ?? 1;
          setIndex(Math.round(track.scrollLeft / (cardWidth + 8)));
        }}
      >
        {node.items.map((item, itemIndex) => {
          const tone = TONE_CLASS[(item.tone ?? 'emerald') as GenUiTone];
          return (
            <article
              key={`${item.title}-${itemIndex}`}
              className={`min-w-[78%] flex-1 snap-center overflow-hidden break-words rounded-xl p-2.5 ring-1 sm:min-w-[46%] lg:min-w-[32%] ${tone.bg} ${tone.ring}`}
            >
              <div className="flex items-start justify-between gap-2">
                <h5 className={`alwah-quran truncate text-[13px] font-bold ${tone.text}`}>{item.title}</h5>
                {item.badge && (
                  <span className="shrink-0 rounded-full bg-white/70 px-1.5 py-0.5 text-[9px] font-extrabold text-slate-600 dark:bg-white/10 dark:text-slate-200">
                    {item.badge}
                  </span>
                )}
              </div>
              {item.text && (
                <p className="alwah-quran mt-1 whitespace-pre-line break-words text-[13px] leading-7 text-slate-700 dark:text-slate-200">
                  {item.text}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------ gallery ----------------------------- */

function Gallery({ node, isAr }: { node: Extract<GenUiNode, { type: 'gallery' }> } & Pick<GenUiProps, 'isAr'>) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const active = openIndex === null ? null : node.images[openIndex];

  useEffect(() => {
    if (openIndex === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenIndex(null);
      if (event.key === 'ArrowRight') setOpenIndex((current) => Math.min(node.images.length - 1, (current ?? 0) + 1));
      if (event.key === 'ArrowLeft') setOpenIndex((current) => Math.max(0, (current ?? 0) - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openIndex, node.images.length]);

  const columns = node.columns === 2 ? 'grid-cols-2' : node.columns === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3';

  return (
    <>
      <div className={`grid gap-2 ${columns}`}>
        {node.images.map((image, index) => (
          <button
            key={`${image.src}-${index}`}
            type="button"
            onClick={() => setOpenIndex(index)}
            className="group relative overflow-hidden rounded-xl ring-1 ring-slate-200/70 dark:ring-white/10"
          >
            <img
              src={image.src}
              alt={image.alt}
              loading="lazy"
              className="h-24 w-full object-cover transition duration-300 group-hover:scale-[1.04] sm:h-28"
            />
            {image.caption && (
              <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/70 to-transparent px-2 pb-1 pt-4 text-start text-[9.5px] font-bold text-white">
                {image.caption}
              </span>
            )}
          </button>
        ))}
      </div>

      {active && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={active.alt || (isAr ? 'معاينة الصورة' : 'Image preview')}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setOpenIndex(null)}
        >
          <figure className="max-h-full max-w-3xl" onClick={(event) => event.stopPropagation()}>
            <img src={active.src} alt={active.alt} className="max-h-[78vh] w-full rounded-2xl object-contain" />
            <figcaption className="mt-2 flex items-center justify-between gap-3 text-[11px] font-bold text-white/80">
              <span>{active.caption ?? active.alt}</span>
              <button
                type="button"
                onClick={() => setOpenIndex(null)}
                aria-label={isAr ? 'إغلاق' : 'Close'}
                className="rounded-lg bg-white/10 p-1 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </figcaption>
          </figure>
        </div>
      )}
    </>
  );
}

/* -------------------------------- flow ------------------------------ */

function Flow({ node, isAr }: { node: Extract<GenUiNode, { type: 'flow' }> } & Pick<GenUiProps, 'isAr'>) {
  const horizontal = node.direction === 'horizontal';
  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white/70 p-3 dark:border-white/10 dark:bg-white/5">
      {node.title && <h5 className="mb-2 text-[11.5px] font-extrabold text-slate-700 dark:text-slate-200">{node.title}</h5>}
      <ol className={horizontal ? 'flex flex-wrap items-stretch gap-2' : 'space-y-2'}>
        {node.steps.map((step, index) => {
          const tone = TONE_CLASS[(step.tone ?? 'emerald') as GenUiTone];
          return (
            <li key={`${step.title}-${index}`} className={horizontal ? 'flex items-center gap-2' : 'relative ps-8'}>
              <span
                className="absolute start-0 grid h-5 w-5 place-items-center rounded-full text-[9.5px] font-extrabold text-white"
                style={{ backgroundColor: tone.solid, position: horizontal ? 'static' : 'absolute' }}
              >
                {index + 1}
              </span>
              <div className={`min-w-0 rounded-xl px-2.5 py-1.5 ring-1 ${tone.bg} ${tone.ring}`}>
                <div className={`text-[11px] font-extrabold ${tone.text}`}>{step.title}</div>
                {step.text && (
                  <p className="text-[10px] leading-4 text-slate-600 dark:text-slate-300">{step.text}</p>
                )}
              </div>
              {horizontal && index < node.steps.length - 1 && (
                <span aria-hidden="true" className="h-px w-4 shrink-0 bg-gradient-to-r from-emerald-300 to-transparent dark:from-emerald-500/40" />
              )}
              {!horizontal && index < node.steps.length - 1 && (
                <span aria-hidden="true" className="absolute start-[9px] top-5 h-[calc(100%-4px)] w-px bg-emerald-200 dark:bg-emerald-500/25" />
              )}
            </li>
          );
        })}
      </ol>
      {horizontal && (
        <span className="sr-only">{isAr ? 'مخطط خطوات' : 'Step flow'}</span>
      )}
    </div>
  );
}

/* -------------------------------- quiz ------------------------------ */

function Quiz({ node, onAction, isAr }: { node: Extract<GenUiNode, { type: 'quiz' }> } & GenUiProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const answered = picked !== null;
  const isCorrect = answered && Boolean(node.options.find((option) => option.id === picked)?.correct);

  const answer = (optionId: string, correct: boolean) => {
    if (answered) return;
    setPicked(optionId);
    onAction({
      kind: 'state',
      nodeId: node.id,
      nodeType: 'quiz',
      payload: { question: node.question, answer: optionId, correct },
    });
  };

  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white/80 p-3 dark:border-white/10 dark:bg-white/5">
      <div className="mb-2 flex items-start justify-between gap-2">
        <p className="text-[11.5px] font-extrabold text-slate-700 dark:text-slate-200">{node.question}</p>
        <span className="shrink-0 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
          {isAr ? 'اختبار' : 'Quiz'}
        </span>
      </div>
      <div className="space-y-1.5">
        {node.options.map((option) => {
          const chosen = picked === option.id;
          const revealCorrect = answered && option.correct;
          return (
            <button
              key={option.id}
              type="button"
              disabled={answered}
              onClick={() => answer(option.id, Boolean(option.correct))}
              className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-start text-[11px] font-bold transition ${
                revealCorrect
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:border-emerald-500/50 dark:bg-emerald-500/15 dark:text-emerald-200'
                  : chosen
                    ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/50 dark:bg-rose-500/15 dark:text-rose-200'
                    : 'border-slate-200 text-slate-600 hover:border-emerald-300 hover:bg-emerald-50/60 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5'
              }`}
            >
              <span>{option.label}</span>
              {revealCorrect && <span className="text-[10px]">✓</span>}
              {chosen && !option.correct && <span className="text-[10px]">✗</span>}
            </button>
          );
        })}
      </div>
      {answered && (
        <div className="mt-2 rounded-xl bg-slate-50 p-2 dark:bg-white/5">
          <p className="text-[10.5px] font-extrabold text-slate-700 dark:text-slate-200">
            {isCorrect ? (isAr ? 'إجابة صحيحة' : 'Correct') : (isAr ? 'إجابة غير صحيحة' : 'Not quite')}
          </p>
          {node.explanation && (
            <p className="mt-0.5 text-[10.5px] leading-5 text-slate-600 dark:text-slate-300">{node.explanation}</p>
          )}
        </div>
      )}
    </div>
  );
}

/* ----------------------------- flashcards --------------------------- */

function Flashcards({ node, isAr }: { node: Extract<GenUiNode, { type: 'flashcards' }> } & Pick<GenUiProps, 'isAr'>) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = node.cards[Math.min(index, node.cards.length - 1)];

  const move = (delta: number) => {
    setFlipped(false);
    setIndex((current) => Math.max(0, Math.min(node.cards.length - 1, current + delta)));
  };

  return (
    <div className="rounded-2xl border border-slate-200/70 bg-white/70 p-2.5 dark:border-white/10 dark:bg-white/5">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
          {node.title ?? (isAr ? 'بطاقات مراجعة' : 'Flashcards')}
        </span>
        <span className="tabular-nums text-[10px] font-bold text-slate-400">
          {index + 1}/{node.cards.length}
        </span>
      </div>
      <button
        type="button"
        onClick={() => setFlipped((value) => !value)}
        className="alwah-genui-flip flex min-h-[86px] w-full items-center justify-center rounded-xl bg-gradient-to-br from-emerald-50 to-amber-50/60 p-3 text-center ring-1 ring-emerald-200/60 transition hover:ring-emerald-300 dark:from-emerald-950/40 dark:to-emerald-900/20 dark:ring-emerald-500/20"
        aria-live="polite"
      >
        <span className={`text-[12px] font-extrabold leading-6 ${flipped ? 'text-emerald-800 dark:text-emerald-200' : 'text-slate-700 dark:text-slate-100'}`}>
          {flipped ? card?.back : card?.front}
        </span>
      </button>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => move(-1)}
          disabled={index === 0}
          className="rounded-lg px-2 py-1 text-[10px] font-extrabold text-slate-500 transition hover:bg-slate-100 disabled:opacity-35 dark:text-slate-400 dark:hover:bg-white/5"
        >
          {isAr ? 'السابق' : 'Previous'}
        </button>
        <button
          type="button"
          onClick={() => setFlipped((value) => !value)}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-extrabold text-emerald-700 transition hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-white/5"
        >
          <RotateCcw className="h-3 w-3" />
          {flipped ? (isAr ? 'السؤال' : 'Front') : (isAr ? 'الإجابة' : 'Answer')}
        </button>
        <button
          type="button"
          onClick={() => move(1)}
          disabled={index === node.cards.length - 1}
          className="rounded-lg px-2 py-1 text-[10px] font-extrabold text-slate-500 transition hover:bg-slate-100 disabled:opacity-35 dark:text-slate-400 dark:hover:bg-white/5"
        >
          {isAr ? 'التالي' : 'Next'}
        </button>
      </div>
    </div>
  );
}

/* -------------------------------- math ------------------------------ */

const MATH_SYMBOLS: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', theta: 'θ', lambda: 'λ', mu: 'μ',
  pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', omega: 'ω', Delta: 'Δ', Sigma: 'Σ', Omega: 'Ω',
  times: '×', div: '÷', pm: '±', cdot: '·', leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠',
  approx: '≈', equiv: '≡', infty: '∞', sum: '∑', prod: '∏', int: '∫', partial: '∂', nabla: '∇',
  in: '∈', notin: '∉', subset: '⊂', cup: '∪', cap: '∩', forall: '∀', exists: '∃', to: '→', rightarrow: '→',
  leftarrow: '←', cdots: '⋯', ldots: '…', therefore: '∴', degree: '°',
};

/** Minimal LaTeX-subset renderer: fractions, roots, scripts and Greek. No HTML injection. */
function MathExpression({ expression }: { expression: string }) {
  let cursor = 0;

  const readGroup = (): string => {
    if (expression.charAt(cursor) === '{') {
      let depth = 0;
      const start = cursor + 1;
      while (cursor < expression.length) {
        if (expression.charAt(cursor) === '{') depth += 1;
        if (expression.charAt(cursor) === '}') {
          depth -= 1;
          if (depth === 0) {
            cursor += 1;
            return expression.slice(start, cursor - 1);
          }
        }
        cursor += 1;
      }
      return expression.slice(start);
    }
    return expression.charAt(cursor++);
  };

  const parse = (stopAtBrace: boolean): ReactNode[] => {
    const out: ReactNode[] = [];
    let buffer = '';
    const flush = () => {
      if (buffer) {
        out.push(buffer);
        buffer = '';
      }
    };

    while (cursor < expression.length) {
      const char = expression.charAt(cursor);

      if (char === '}' && stopAtBrace) break;

      if (char === '\\') {
        cursor += 1;
        let name = '';
        while (cursor < expression.length && /[a-zA-Z]/.test(expression.charAt(cursor))) name += expression.charAt(cursor++);
        if (name === 'frac' || name === 'dfrac') {
          flush();
          const numerator = readGroup();
          const denominator = readGroup();
          out.push(
            <span key={`frac-${cursor}`} className="mx-0.5 inline-flex flex-col items-center align-middle text-[0.85em] leading-tight">
              <span className="px-1">{numerator}</span>
              <span className="w-full border-t border-current px-1">{denominator}</span>
            </span>
          );
        } else if (name === 'sqrt') {
          flush();
          out.push(
            <span key={`sqrt-${cursor}`} className="whitespace-nowrap">
              √<span className="border-t border-current pt-0.5">{readGroup()}</span>
            </span>
          );
        } else if (name === 'text' || name === 'mathrm') {
          flush();
          out.push(<span key={`text-${cursor}`}>{readGroup()}</span>);
        } else {
          buffer += MATH_SYMBOLS[name] ?? name;
        }
        continue;
      }

      if (char === '^' || char === '_') {
        flush();
        cursor += 1;
        const group = readGroup();
        out.push(
          char === '^' ? (
            <sup key={`sup-${cursor}`} className="text-[0.72em]">{group}</sup>
          ) : (
            <sub key={`sub-${cursor}`} className="text-[0.72em]">{group}</sub>
          )
        );
        continue;
      }

      if (char === '{') {
        cursor += 1;
        const nested = parse(true);
        cursor += 1;
        out.push(<span key={`grp-${cursor}`}>{nested}</span>);
        continue;
      }

      buffer += char;
      cursor += 1;
    }

    flush();
    return out;
  };

  return <>{parse(false)}</>;
}

/* -------------------------------- file ------------------------------ */

const FILE_ICON = {
  pdf: FileText,
  doc: FileText,
  image: FileImage,
  audio: FileAudio,
  video: FileVideo,
  sheet: FileSpreadsheet,
  other: Paperclip,
} as const;

function FileCard({ node, isAr }: { node: Extract<GenUiNode, { type: 'file' }> } & Pick<GenUiProps, 'isAr'>) {
  const Icon = FILE_ICON[node.kind];
  return (
    <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200/70 bg-white/80 p-2.5 dark:border-white/10 dark:bg-white/5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11.5px] font-extrabold text-slate-700 dark:text-slate-200">{node.name}</p>
        <p className="text-[10px] font-bold text-slate-400">
          {node.kind.toUpperCase()}
          {node.size ? ` · ${node.size}` : ''}
        </p>
      </div>
      {node.href ? (
        <a
          href={node.href}
          target="_blank"
          rel="noreferrer noopener"
          download={node.name}
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-extrabold text-white transition hover:bg-emerald-700"
        >
          <Download className="h-3 w-3" />
          {isAr ? 'تنزيل' : 'Download'}
        </a>
      ) : (
        <span className="text-[10px] font-bold text-slate-400">{isAr ? 'مرفق' : 'Attached'}</span>
      )}
    </div>
  );
}

export { Carousel, Gallery, Flow, Quiz, Flashcards, MathExpression, FileCard };
