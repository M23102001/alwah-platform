import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, MessageSquarePlus, Search, Sparkles, Trash2, X } from 'lucide-react';

export interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: number;
  count: number;
}

function relativeTime(isAr: boolean, ts: number): string {
  const diff = Date.now() - ts;
  const minutes = Math.round(diff / 60_000);
  if (minutes < 1) return isAr ? 'الآن' : 'just now';
  if (minutes < 60) return isAr ? `قبل ${minutes} د` : `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return isAr ? `قبل ${hours} س` : `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return isAr ? `قبل ${days} ي` : `${days}d ago`;
  return new Date(ts).toLocaleDateString(isAr ? 'ar-EG' : 'en-GB');
}

export function HistoryDrawer({
  open,
  onClose,
  onOpen,
  conversations,
  activeId,
  onSelect,
  onNew,
  onDelete,
  isAr,
}: {
  open: boolean;
  onClose: () => void;
  onOpen: () => void;
  conversations: ConversationSummary[];
  activeId: string;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  isAr: boolean;
}) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return conversations;
    return conversations.filter((conversation) => conversation.title.toLowerCase().includes(term));
  }, [conversations, query]);

  return (
    <>
      {open && (
        <div className="alwah-fade-in fixed inset-0 z-[45] bg-slate-950/40 backdrop-blur-[2px]" onClick={onClose} />
      )}

      {!open && (
        <button
          type="button"
          onClick={onOpen}
          aria-label={isAr ? 'فتح سجل المحادثات' : 'Open chat history'}
          className="alwah-history-tab group"
        >
          {isAr ? (
            <ChevronLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" />
          ) : (
            <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          )}
          <span className="text-[10px] font-extrabold">{isAr ? 'السجل' : 'History'}</span>
        </button>
      )}

      <aside data-open={open ? 'true' : 'false'} className="alwah-history-drawer flex flex-col">
        <div className="flex items-center justify-between gap-2 px-4 pt-4">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-900 text-amber-300 shadow-md">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-[13px] font-extrabold text-slate-900 dark:text-white">
                {isAr ? 'سجل المحادثات' : 'Chat history'}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {isAr ? `${conversations.length} محادثة محفوظة` : `${conversations.length} saved threads`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 dark:hover:bg-white/10"
            aria-label="close history"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={onNew}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-emerald-700 to-emerald-600 px-3 py-2.5 text-[12.5px] font-extrabold text-white shadow-md shadow-emerald-900/20 transition hover:shadow-lg active:scale-[0.99]"
          >
            <MessageSquarePlus className="h-4 w-4" />
            {isAr ? 'محادثة جديدة' : 'New conversation'}
          </button>
        </div>

        <div className="px-3 pt-3">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200/90 bg-slate-50/80 px-2.5 py-1.5 dark:border-white/10 dark:bg-white/5">
            <Search className="h-3.5 w-3.5 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={isAr ? 'ابحث في المحادثات' : 'Search conversations'}
              className="w-full bg-transparent text-[12px] text-slate-700 placeholder:text-slate-400 focus:outline-none dark:text-slate-200"
            />
          </div>
        </div>

        <div className="alwah-agent-scroll mt-2 min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
          {filtered.length === 0 ? (
            <p className="px-3 py-8 text-center text-[11.5px] text-slate-400">
              {isAr ? 'لا توجد محادثات بعد' : 'No conversations yet'}
            </p>
          ) : (
            filtered.map((conversation) => {
              const active = conversation.id === activeId;
              return (
                <div
                  key={conversation.id}
                  className={`group flex items-center gap-1 rounded-xl px-2 py-2 transition ${
                    active ? 'bg-emerald-50 dark:bg-emerald-900/40' : 'hover:bg-slate-50 dark:hover:bg-white/5'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(conversation.id);
                      onClose();
                    }}
                    className="min-w-0 flex-1 text-start"
                  >
                    <p
                      className={`truncate text-[12px] font-bold ${
                        active ? 'text-emerald-800 dark:text-emerald-200' : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {conversation.title}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-400">
                      <span>{relativeTime(isAr, conversation.updatedAt)}</span>
                      <span>·</span>
                      <span>
                        {conversation.count} {isAr ? 'رسالة' : 'msgs'}
                      </span>
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(conversation.id)}
                    className="rounded-lg p-1 text-slate-300 opacity-0 transition hover:bg-rose-100 hover:text-rose-600 group-hover:opacity-100 dark:hover:bg-rose-950/50"
                    aria-label="delete conversation"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="border-t border-slate-200/80 px-3 py-2.5 text-[10px] leading-4 text-slate-400 dark:border-white/10">
          {isAr
            ? 'المحادثات محفوظة على جهازك، وسجل العمليات يُراجع من الإدارة العلمية.'
            : 'Threads stay on your device; operations are audited by the academic team.'}
        </div>
      </aside>
    </>
  );
}
