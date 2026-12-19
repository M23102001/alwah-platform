import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import type { SurahMeta } from '../types';

function normalizeArabic(text: string): string {
  return text
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '') // strip tashkeel & quranic marks
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .toLowerCase()
    .trim();
}

export function SearchableSurahSelect({
  label,
  surahs,
  value,
  onChange,
  placeholder = 'ابحث باسم السورة أو رقمها...',
  allowEmpty = false,
  emptyLabel = '— بدون —',
}: {
  label?: string;
  surahs: SurahMeta[];
  value: number | null;
  onChange: (surahNumber: number | null) => void;
  placeholder?: string;
  allowEmpty?: boolean;
  emptyLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = surahs.find((s) => s.number === value) ?? null;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const filtered = useMemo(() => {
    const q = normalizeArabic(query);
    if (!q) return surahs;
    return surahs.filter(
      (s) =>
        String(s.number) === q ||
        String(s.number).includes(q) ||
        normalizeArabic(s.name_ar).includes(q)
    );
  }, [surahs, query]);

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      {label && (
        <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          {label}
        </span>
      )}

      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setQuery('');
        }}
        className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 hover:border-[#065F46] focus:outline-none focus:ring-2 focus:ring-emerald-800/15 cursor-pointer text-start"
      >
        <span className="truncate font-medium">
          {selected ? `${selected.number}. ${selected.name_ar} (${selected.ayah_count})` : emptyLabel}
        </span>
        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
      </button>

      {open && (
        <div className="absolute z-40 mt-1 w-full min-w-[230px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 relative">
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholder}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 ps-8 pe-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-[#065F46] focus:outline-none"
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute start-4 top-4" />
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-slate-50 dark:divide-slate-800">
            {allowEmpty && (
              <button
                type="button"
                onClick={() => {
                  onChange(null);
                  setOpen(false);
                }}
                className="w-full px-3 py-2 text-start text-xs text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                {emptyLabel}
              </button>
            )}
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-400">لا توجد سورة مطابقة</div>
            ) : (
              filtered.map((s) => (
                <button
                  key={s.number}
                  type="button"
                  onClick={() => {
                    onChange(s.number);
                    setOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-start text-xs flex items-center justify-between hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer ${
                    s.number === value
                      ? 'bg-emerald-50/80 dark:bg-emerald-950/60 font-bold text-[#065F46] dark:text-emerald-400'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <span>
                    {s.number}. {s.name_ar}
                  </span>
                  <span className="text-[11px] text-slate-400">{s.ayah_count}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
