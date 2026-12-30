import { useMemo, useState } from 'react';
import { ArrowDownUp, ChevronLeft, ChevronRight, Download, Search } from 'lucide-react';
import type { TableCell, TableNode } from './types';

function cellText(value: TableCell | undefined): string {
  if (value === null || value === undefined) return '—';
  return typeof value === 'number' ? new Intl.NumberFormat('en-US').format(value) : String(value);
}

function csvEscape(value: TableCell | undefined): string {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Sortable, searchable, exportable table rendered from agent data. */
export function DataTable({ node, isAr }: { node: TableNode; isAr: boolean }) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);

  const pageSize = node.pageSize ?? 10;

  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    let result = node.rows;
    if (needle) {
      result = result.filter((row) =>
        node.columns.some((column) => cellText(row[column.key]).toLowerCase().includes(needle))
      );
    }
    if (sortKey) {
      const column = node.columns.find((entry) => entry.key === sortKey);
      const numeric = column?.type === 'number';
      result = [...result].sort((a, b) => {
        const left = a[sortKey];
        const right = b[sortKey];
        const delta = numeric
          ? Number(left ?? 0) - Number(right ?? 0)
          : cellText(left).localeCompare(cellText(right), isAr ? 'ar' : 'en');
        return sortDir === 'asc' ? delta : -delta;
      });
    }
    return result;
  }, [node.columns, node.rows, query, sortKey, sortDir, isAr]);

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const visible = rows.slice(safePage * pageSize, safePage * pageSize + pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((current) => (current === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(0);
  };

  const exportCsv = () => {
    const header = node.columns.map((column) => csvEscape(column.label)).join(',');
    const body = rows.map((row) => node.columns.map((column) => csvEscape(row[column.key])).join(',')).join('\n');
    // BOM keeps Arabic readable when the file opens in Excel.
    const blob = new Blob([`\ufeff${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(node.title ?? 'table').replace(/[\\/:*?"<>|]/g, '-')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white/85 dark:border-white/10 dark:bg-white/5">
      {(node.title || node.searchable || node.exportable) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-3 py-2 dark:border-white/10">
          {node.title && (
            <span className="text-[12px] font-extrabold text-slate-700 dark:text-slate-200">{node.title}</span>
          )}
          <div className="ms-auto flex items-center gap-1.5">
            {node.searchable && (
              <label className="relative">
                <Search className="pointer-events-none absolute inset-y-0 start-2 my-auto h-3 w-3 text-slate-400" />
                <input
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setPage(0);
                  }}
                  placeholder={isAr ? 'بحث…' : 'Search…'}
                  aria-label={isAr ? 'بحث في الجدول' : 'Search table'}
                  className="h-7 w-32 rounded-lg border border-slate-200 bg-white/70 ps-7 pe-2 text-[11px] font-semibold text-slate-700 outline-none transition focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/15 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                />
              </label>
            )}
            {node.exportable && (
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[10.5px] font-bold text-slate-600 transition hover:border-emerald-400 hover:text-emerald-700 dark:border-white/10 dark:text-slate-300 dark:hover:text-emerald-300"
              >
                <Download className="h-3 w-3" />
                CSV
              </button>
            )}
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[11.5px]">
          <thead>
            <tr className="bg-slate-50/80 dark:bg-white/5">
              {node.columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={`whitespace-nowrap px-3 py-2 font-extrabold text-slate-500 dark:text-slate-300 ${
                    column.align === 'end' ? 'text-end' : 'text-start'
                  }`}
                >
                  {node.sortable ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(column.key)}
                      className="inline-flex items-center gap-1 transition hover:text-emerald-700 dark:hover:text-emerald-300"
                      aria-label={`${column.label} — ${isAr ? 'ترتيب' : 'sort'}`}
                    >
                      {column.label}
                      <ArrowDownUp
                        className={`h-2.5 w-2.5 ${sortKey === column.key ? 'text-emerald-600 dark:text-emerald-300' : 'opacity-40'}`}
                      />
                    </button>
                  ) : (
                    column.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={node.columns.length} className="px-3 py-6 text-center text-[11px] font-bold text-slate-400">
                  {isAr ? 'لا توجد نتائج مطابقة' : 'No matching rows'}
                </td>
              </tr>
            )}
            {visible.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                className="border-t border-slate-100 transition hover:bg-emerald-50/40 dark:border-white/5 dark:hover:bg-emerald-950/20"
              >
                {node.columns.map((column) => {
                  const value = row[column.key];
                  return (
                    <td
                      key={column.key}
                      className={`px-3 py-2 ${column.align === 'end' ? 'text-end' : 'text-start'} ${
                        column.type === 'number'
                          ? 'tabular-nums font-bold text-slate-700 dark:text-slate-200'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {column.type === 'badge' ? (
                        <span className="inline-flex rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 ring-1 ring-emerald-200/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-500/20">
                          {cellText(value)}
                        </span>
                      ) : (
                        cellText(value)
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pageCount > 1 && (
        <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-1.5 text-[10.5px] font-bold text-slate-500 dark:border-white/10 dark:text-slate-400">
          <span>
            {isAr ? `صفحة ${safePage + 1} من ${pageCount}` : `Page ${safePage + 1} of ${pageCount}`}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPage(Math.max(0, safePage - 1))}
              disabled={safePage === 0}
              aria-label={isAr ? 'السابق' : 'Previous'}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 transition hover:border-emerald-400 disabled:opacity-40 dark:border-white/10"
            >
              <ChevronRight className="h-3 w-3 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => setPage(Math.min(pageCount - 1, safePage + 1))}
              disabled={safePage >= pageCount - 1}
              aria-label={isAr ? 'التالي' : 'Next'}
              className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 transition hover:border-emerald-400 disabled:opacity-40 dark:border-white/10"
            >
              <ChevronLeft className="h-3 w-3 rtl:rotate-180" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
