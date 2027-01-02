import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Command, CornerDownLeft, Search } from 'lucide-react';

export interface PaletteCommand {
  id: string;
  label: string;
  hint?: string;
  group: string;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  commands,
  isAr,
}: {
  open: boolean;
  onClose: () => void;
  commands: PaletteCommand[];
  isAr: boolean;
}) {
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return commands;
    return commands.filter(
      (command) =>
        command.label.toLowerCase().includes(term) ||
        command.group.toLowerCase().includes(term) ||
        (command.hint ?? '').toLowerCase().includes(term)
    );
  }, [commands, query]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setIndex(0);
    const timer = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    setIndex(0);
  }, [query]);

  if (!open) return null;

  const groups = filtered.reduce<Record<string, PaletteCommand[]>>((acc, command) => {
    acc[command.group] = [...(acc[command.group] ?? []), command];
    return acc;
  }, {});

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center p-4 pt-[12vh]">
      <div className="alwah-fade-in absolute inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={onClose} />
      <div
        className="alwah-pop relative w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0a1712]"
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose();
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setIndex((value) => Math.min(value + 1, filtered.length - 1));
          }
          if (event.key === 'ArrowUp') {
            event.preventDefault();
            setIndex((value) => Math.max(value - 1, 0));
          }
          if (event.key === 'Enter') {
            event.preventDefault();
            const command = filtered[index];
            if (command) {
              command.run();
              onClose();
            }
          }
        }}
      >
        <div className="flex items-center gap-2 border-b border-slate-200/80 px-3 py-2.5 dark:border-white/10">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={isAr ? 'اكتب أمراً أو سؤالاً…' : 'Type a command or a question…'}
            className="w-full bg-transparent text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none dark:text-white"
          />
          <kbd className="hidden rounded-md border border-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-400 sm:block dark:border-white/10">
            ESC
          </kbd>
        </div>

        <div className="max-h-[52vh] overflow-y-auto p-1.5 alwah-agent-scroll">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-[12px] text-slate-400">
              {isAr ? 'لا نتائج' : 'No results'}
            </p>
          ) : (
            Object.entries(groups).map(([group, items]) => (
              <div key={group} className="mb-1">
                <p className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-slate-400">{group}</p>
                {items.map((command) => {
                  const active = filtered.indexOf(command) === index;
                  return (
                    <button
                      key={command.id}
                      type="button"
                      onMouseEnter={() => setIndex(filtered.indexOf(command))}
                      onClick={() => {
                        command.run();
                        onClose();
                      }}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start transition ${
                        active ? 'bg-emerald-50 dark:bg-emerald-900/40' : 'hover:bg-slate-50 dark:hover:bg-white/5'
                      }`}
                    >
                      <Command className={`h-3.5 w-3.5 ${active ? 'text-emerald-600' : 'text-slate-400'}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-bold text-slate-700 dark:text-slate-200">
                          {command.label}
                        </span>
                        {command.hint && (
                          <span className="block truncate text-[10.5px] text-slate-400">{command.hint}</span>
                        )}
                      </span>
                      {active && <CornerDownLeft className="h-3.5 w-3.5 text-emerald-500" />}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200/80 px-3 py-2 text-[10px] text-slate-400 dark:border-white/10">
          <span className="flex items-center gap-1">
            <ArrowLeft className="h-3 w-3" />
            {isAr ? 'الأسهم للتنقل · Enter للتشغيل' : 'Arrows to move · Enter to run'}
          </span>
          <span>{filtered.length}</span>
        </div>
      </div>
    </div>
  );
}
