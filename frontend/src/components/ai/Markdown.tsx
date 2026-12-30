import type { ReactNode } from 'react';

const INLINE_PATTERN = /(\*\*[^*]+\*\*|`[^`]+`|﴿[^﴾]+﴾|\[[^\]]+\]\([^)]+\))/g;

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let index = 0;
  for (const match of text.matchAll(INLINE_PATTERN)) {
    const token = match[0];
    const start = match.index ?? 0;
    if (start > index) nodes.push(text.slice(index, start));
    const key = `${keyPrefix}-${start}`;

    if (token.startsWith('**')) {
      nodes.push(
        <strong key={key} className="font-extrabold text-[#065F46] dark:text-amber-200">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="rounded-md bg-slate-900/8 dark:bg-white/10 px-1.5 py-0.5 text-[12.5px] font-mono text-[#065F46] dark:text-emerald-200"
          dir="ltr"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('﴿')) {
      nodes.push(
        <span key={key} className="alwah-quran">
          {token}
        </span>
      );
    } else {
      const linkMatch = /\[([^\]]+)\]\(([^)]+)\)/.exec(token);
      nodes.push(
        <a
          key={key}
          href={linkMatch?.[2] ?? '#'}
          target="_blank"
          rel="noreferrer"
          className="font-bold text-emerald-700 underline decoration-emerald-400/60 underline-offset-2 dark:text-emerald-300"
        >
          {linkMatch?.[1] ?? token}
        </a>
      );
    }
    index = start + token.length;
  }
  if (index < text.length) nodes.push(text.slice(index));
  return nodes;
}

export function Markdown({ text, className = '' }: { text: string; className?: string }) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let code: { lang: string; lines: string[] } | null = null;

  const flushList = () => {
    if (!list) return;
    const items = list.items.map((item, i) => (
      <li key={`li-${blocks.length}-${i}`} className="leading-7">
        {renderInline(item, `li-${blocks.length}-${i}`)}
      </li>
    ));
    blocks.push(
      list.ordered ? (
        <ol key={`ol-${blocks.length}`} className="list-decimal ps-5 space-y-1 marker:text-emerald-600 dark:marker:text-emerald-400">
          {items}
        </ol>
      ) : (
        <ul key={`ul-${blocks.length}`} className="list-disc ps-5 space-y-1 marker:text-emerald-500/80">
          {items}
        </ul>
      )
    );
    list = null;
  };

  const flushCode = () => {
    if (!code) return;
    blocks.push(
      <pre
        key={`pre-${blocks.length}`}
        dir="auto"
        className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-[12.5px] leading-6 text-slate-800 dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
      >
        <code>{code.lines.join('\n')}</code>
      </pre>
    );
    code = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+$/, '');

    if (line.trim().startsWith('```')) {
      if (code) flushCode();
      else {
        flushList();
        code = { lang: line.trim().slice(3).trim(), lines: [] };
      }
      continue;
    }
    if (code) {
      code.lines.push(rawLine);
      continue;
    }

    if (!line.trim()) {
      flushList();
      continue;
    }

    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      flushList();
      const level = heading[1]?.length ?? 3;
      const content = renderInline(heading[2] ?? '', `h-${blocks.length}`);
      const size = level <= 2 ? 'text-base' : 'text-sm';
      blocks.push(
        <h4
          key={`h-${blocks.length}`}
          className={`${size} font-extrabold text-slate-900 dark:text-white flex items-center gap-2 mt-1`}
        >
          <span className="w-1.5 h-4 rounded-full bg-gradient-to-b from-emerald-500 to-emerald-700 shrink-0" />
          <span>{content}</span>
        </h4>
      );
      continue;
    }

    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      flushList();
      blocks.push(<hr key={`hr-${blocks.length}`} className="border-slate-200/80 dark:border-white/10" />);
      continue;
    }

    if (line.trim().startsWith('>')) {
      flushList();
      blocks.push(
        <blockquote
          key={`bq-${blocks.length}`}
          className="border-s-2 border-emerald-400/70 bg-emerald-50/60 dark:bg-emerald-950/30 px-3 py-2 rounded-e-lg text-[13px] text-emerald-900 dark:text-emerald-200"
        >
          {renderInline(line.replace(/^\s*>\s?/, ''), `bq-${blocks.length}`)}
        </blockquote>
      );
      continue;
    }

    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    if (bullet) {
      if (!list || list.ordered) {
        flushList();
        list = { ordered: false, items: [] };
      }
      list.items.push(bullet[1] ?? '');
      continue;
    }

    const ordered = /^\s*(\d+)[.)]\s+(.*)$/.exec(line);
    if (ordered) {
      if (!list || !list.ordered) {
        flushList();
        list = { ordered: true, items: [] };
      }
      list.items.push(ordered[2] ?? '');
      continue;
    }

    flushList();
    blocks.push(
      <p key={`p-${blocks.length}`} className="leading-7">
        {renderInline(line, `p-${blocks.length}`)}
      </p>
    );
  }

  flushList();
  flushCode();

  return <div className={`space-y-2 ${className}`}>{blocks}</div>;
}
