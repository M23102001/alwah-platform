import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';

export function SearchableAyahSelect({
  label,
  numbers,
  value,
  onChange,
  disabled = false,
  prefix = 'آية',
}: {
  label?: string;
  numbers: number[];
  value: number | null;
  onChange: (ayah: number) => void;
  disabled?: boolean;
  prefix?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const filtered = numbers.filter((n) => {
    const q = query.trim();
    if (!q) return true;
    return String(n).includes(q) || `${prefix} ${n}`.includes(q);
  });

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      {label && (
        <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          {label}
        </span>
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 hover:border-[#065F46] focus:outline-none disabled:opacity-50 cursor-pointer"
      >
        <span className="truncate font-semibold">
          {value ? `${prefix} ${value}` : '—'}
        </span>
        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
      </button>

      {open && !disabled && (
        <div className="absolute z-50 mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              inputMode="numeric"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="اكتب رقم الآية..."
              className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-slate-100/60 dark:divide-slate-800/60">
            {filtered.length === 0 ? (
              <div className="p-3 text-center text-xs text-slate-400">لا توجد آية مطابقة</div>
            ) : (
              filtered.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    onChange(n);
                    setOpen(false);
                    setQuery('');
                  }}
                  className={`w-full text-right px-3.5 py-2 text-sm flex items-center justify-between hover:bg-emerald-50 dark:hover:bg-emerald-950/60 cursor-pointer ${
                    value === n ? 'bg-emerald-50 dark:bg-emerald-950/60 font-bold text-[#065F46] dark:text-emerald-400' : ''
                  }`}
                >
                  <span>{prefix} {n}</span>
                  <span className="text-[11px] text-slate-400">#{n}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
