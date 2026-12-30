import { useState, type ReactNode } from 'react';
import {
  Check,
  Copy,
  Download,
  MoreHorizontal,
  Pencil,
  Quote,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Volume2,
} from 'lucide-react';

export interface MessageActionHandlers {
  onCopy: () => void;
  onRegenerate?: () => void;
  onEdit?: () => void;
  onQuote?: () => void;
  onRead?: () => void;
  onDelete: () => void;
  onExport?: () => void;
  onFeedback?: (rating: 'up' | 'down') => void;
}

function IconButton({
  label,
  onClick,
  active = false,
  tone = 'default',
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  tone?: 'default' | 'danger';
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`inline-flex h-7 items-center gap-1 rounded-lg px-1.5 text-[10.5px] font-bold transition ${
        active
          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200'
          : tone === 'danger'
          ? 'text-slate-400 hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-950/40'
          : 'text-slate-400 hover:bg-slate-100 hover:text-emerald-700 dark:hover:bg-white/10 dark:hover:text-emerald-300'
      }`}
    >
      {children}
    </button>
  );
}

export function MessageActions({
  role,
  isAr,
  handlers,
  feedback,
  copied,
}: {
  role: 'user' | 'model';
  isAr: boolean;
  handlers: MessageActionHandlers;
  feedback?: 'up' | 'down' | null;
  copied?: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="relative mt-1.5 flex items-center gap-0.5">
      <IconButton label={isAr ? 'نسخ' : 'Copy'} onClick={handlers.onCopy} active={copied}>
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        <span className="hidden sm:inline">{copied ? (isAr ? 'تم' : 'Done') : isAr ? 'نسخ' : 'Copy'}</span>
      </IconButton>

      {role === 'model' && handlers.onRegenerate && (
        <IconButton label={isAr ? 'إعادة التنفيذ' : 'Regenerate'} onClick={handlers.onRegenerate}>
          <RefreshCw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{isAr ? 'إعادة' : 'Retry'}</span>
        </IconButton>
      )}

      {role === 'model' && handlers.onRead && (
        <IconButton label={isAr ? 'قراءة بصوت عالٍ' : 'Read aloud'} onClick={handlers.onRead}>
          <Volume2 className="h-3.5 w-3.5" />
        </IconButton>
      )}

      {role === 'model' && handlers.onFeedback && (
        <>
          <IconButton
            label={isAr ? 'رد مفيد' : 'Helpful'}
            onClick={() => handlers.onFeedback?.('up')}
            active={feedback === 'up'}
          >
            <ThumbsUp className="h-3.5 w-3.5" />
          </IconButton>
          <IconButton
            label={isAr ? 'رد غير دقيق' : 'Not accurate'}
            onClick={() => handlers.onFeedback?.('down')}
            active={feedback === 'down'}
          >
            <ThumbsDown className="h-3.5 w-3.5" />
          </IconButton>
        </>
      )}

      <IconButton label={isAr ? 'خيارات أخرى' : 'More'} onClick={() => setMenuOpen((value) => !value)}>
        <MoreHorizontal className="h-3.5 w-3.5" />
      </IconButton>

      {menuOpen && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
          <div className="alwah-pop absolute bottom-8 start-0 z-30 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl dark:border-white/10 dark:bg-[#0a1712]">
            {role === 'user' && handlers.onEdit && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  handlers.onEdit?.();
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-[11.5px] font-bold text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/5"
              >
                <Pencil className="h-3.5 w-3.5" />
                {isAr ? 'تعديل وإعادة إرسال' : 'Edit & resend'}
              </button>
            )}
            {handlers.onQuote && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  handlers.onQuote?.();
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-[11.5px] font-bold text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/5"
              >
                <Quote className="h-3.5 w-3.5" />
                {isAr ? 'اقتباس في المحرر' : 'Quote in composer'}
              </button>
            )}
            {handlers.onExport && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  handlers.onExport?.();
                }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-[11.5px] font-bold text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/5"
              >
                <Download className="h-3.5 w-3.5" />
                {isAr ? 'تصدير الرسالة' : 'Export message'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                handlers.onDelete();
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-[11.5px] font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {isAr ? 'حذف الرسالة' : 'Delete message'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
