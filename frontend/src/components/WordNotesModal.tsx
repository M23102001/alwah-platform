import { useEffect, useRef, useState } from 'react';
import { Bold, Download, Eraser, Italic, List, Printer, Underline, X } from 'lucide-react';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { Button, Card } from './ui';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function WordNotesModal({
  onClose,
  sessionTitle,
}: {
  onClose: () => void;
  sessionTitle?: string;
}) {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const editorRef = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState(
    () => localStorage.getItem('alwah_notes_title') || sessionTitle || (isAr ? 'ملاحظات الحلقة' : 'Session Notes')
  );
  const [fontSize, setFontSize] = useState<'3' | '4' | '5'>('4');

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    const saved = localStorage.getItem('alwah_notes_html') || '';
    el.innerHTML = saved === '<p>اكتب ملاحظاتك هنا...</p>' ? '' : saved;
  }, []);

  const persist = () => {
    if (editorRef.current) {
      localStorage.setItem('alwah_notes_html', editorRef.current.innerHTML);
    }
    localStorage.setItem('alwah_notes_title', title);
  };

  const exec = (cmd: string, val?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, val);
    persist();
  };

  const buildDoc = () => {
    const safeTitle = escapeHtml(title || (isAr ? 'ملاحظات الحلقة' : 'Session Notes'));
    const bodyHtml = editorRef.current?.innerHTML || '';
    const dir = isAr ? 'rtl' : 'ltr';
    return `<!doctype html><html lang="${isAr ? 'ar' : 'en'}" dir="${dir}"><head><meta charset="utf-8"><title>${safeTitle}</title><style>body{font-family:Tahoma,'Segoe UI',Arial,sans-serif;padding:32px;line-height:1.8;color:#0f172a;max-width:780px;margin:0 auto;}h1{color:#065f46;border-bottom:2px solid #c59b38;padding-bottom:8px;font-size:22px;margin-bottom:16px;}ul,ol{padding-inline-start:24px;}@media print{body{padding:16px;}}</style></head><body><h1>${safeTitle}</h1><div>${bodyHtml}</div></body></html>`;
  };

  const downloadWord = () => {
    const doc = buildDoc();
    const blob = new Blob(['\ufeff', doc], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeFile = (title || 'notes').replace(/[^\u0600-\u06FFa-zA-Z0-9_-]+/g, '-').slice(0, 40) || 'notes';
    link.download = `${safeFile}.doc`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const printPdf = () => {
    const doc = buildDoc();
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const win = iframe.contentWindow;
    if (win) {
      win.document.open();
      win.document.write(doc);
      win.document.close();
      win.focus();
      window.setTimeout(() => {
        try {
          win.print();
        } finally {
          window.setTimeout(() => iframe.remove(), 2000);
        }
      }, 250);
    } else {
      iframe.remove();
    }
  };

  const clearNotes = () => {
    if (!window.confirm(isAr ? 'هل تريد مسح جميع الملاحظات؟' : 'Clear all notes?')) return;
    if (editorRef.current) editorRef.current.innerHTML = '';
    localStorage.removeItem('alwah_notes_html');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <Card className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-[#1A1D24] border border-slate-700 text-white rounded-2xl overflow-hidden shadow-2xl">
        <div className="p-3 sm:p-4 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              localStorage.setItem('alwah_notes_title', e.target.value);
            }}
            placeholder={isAr ? 'عنوان الملاحظات...' : 'Notes title...'}
            className="flex-1 min-w-[180px] rounded-xl bg-slate-800 border border-slate-700 px-3 py-1.5 text-sm font-bold text-amber-200 focus:outline-none focus:border-emerald-500"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <Button type="button" size="sm" variant="primary" onClick={downloadWord}>
              <Download className="w-3.5 h-3.5" />
              {isAr ? 'تنزيل Word' : 'Export .doc'}
            </Button>
            <Button type="button" size="sm" variant="gold" onClick={printPdf}>
              <Printer className="w-3.5 h-3.5" />
              {isAr ? 'طباعة / PDF' : 'Print / PDF'}
            </Button>
            <Button type="button" size="sm" variant="secondary" onClick={onClose}>
              <X className="w-3.5 h-3.5" />
              {isAr ? 'إغلاق' : 'Close'}
            </Button>
          </div>
        </div>

        <div className="px-3 py-2 bg-slate-900/70 border-b border-slate-800 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => exec('bold')}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            title={isAr ? 'عريض' : 'Bold'}
          >
            <Bold className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => exec('italic')}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            title={isAr ? 'مائل' : 'Italic'}
          >
            <Italic className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => exec('underline')}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            title={isAr ? 'تسطير' : 'Underline'}
          >
            <Underline className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => exec('insertUnorderedList')}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            title={isAr ? 'قائمة نقطية' : 'Bullets'}
          >
            <List className="w-4 h-4" />
          </button>
          <select
            value={fontSize}
            onChange={(e) => {
              const sz = e.target.value as '3' | '4' | '5';
              setFontSize(sz);
              exec('fontSize', sz);
            }}
            className="rounded-lg bg-slate-800 border border-slate-700 text-xs px-2 py-1 text-slate-200"
            title={isAr ? 'حجم الخط' : 'Font size'}
          >
            <option value="3">{isAr ? 'خط صغير' : 'Small'}</option>
            <option value="4">{isAr ? 'خط متوسط' : 'Medium'}</option>
            <option value="5">{isAr ? 'خط كبير' : 'Large'}</option>
          </select>
          <button
            type="button"
            onClick={clearNotes}
            className="ms-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600/20 hover:bg-red-600/35 text-red-300 text-xs font-bold cursor-pointer"
          >
            <Eraser className="w-3.5 h-3.5" />
            {isAr ? 'مسح الكل' : 'Clear'}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 bg-slate-950/60">
          <div
            ref={editorRef}
            contentEditable
            onInput={persist}
            dir={isAr ? 'rtl' : 'ltr'}
            suppressContentEditableWarning
            className="min-h-[320px] max-w-3xl mx-auto bg-white text-slate-900 p-5 sm:p-8 rounded-xl shadow-md border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 leading-8 text-base"
          />
          <p className="text-center text-[11px] text-slate-400 mt-3">
            {isAr
              ? 'تُحفظ ملاحظاتك تلقائياً على جهازك ويمكنك تنزيلها بصيغة Word أو PDF.'
              : 'Your notes auto-save locally on this device and can be exported as Word (.doc) or PDF.'}
          </p>
        </div>
      </Card>
    </div>
  );
}
