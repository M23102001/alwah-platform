import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCheck, MessageSquare, Search, Send } from 'lucide-react';
import { Badge, Button, Card } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { portalApi, type InboxContact, type InboxMessage } from '../services/portal.api';

const URL_REGEX = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;

function renderMessageWithLinks(text: string, isMine: boolean): ReactNode {
  const parts = text.split(URL_REGEX);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (/^(https?:\/\/|www\.)/i.test(part)) {
      const href = part.startsWith('http') ? part : `https://${part}`;
      return (
        <a
          key={idx}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={`underline font-bold break-all ${
            isMine ? 'text-amber-200 hover:text-white' : 'text-[#065F46] dark:text-emerald-400 hover:opacity-80'
          }`}
        >
          {part}
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function roleLabel(role: string, isAr: boolean): string {
  if (role === 'admin') return isAr ? 'الإدارة' : 'Admin';
  if (role === 'teacher') return isAr ? 'معلم' : 'Teacher';
  if (role === 'parent') return isAr ? 'ولي أمر' : 'Parent';
  return isAr ? 'طالب' : 'Student';
}

function avatarColor(role: string): string {
  if (role === 'admin') return 'bg-amber-600 text-white';
  if (role === 'teacher') return 'bg-[#065F46] text-amber-200';
  return 'bg-slate-700 text-white';
}

export function PortalInboxPage() {
  const { user } = useAuth();
  const { lang } = useThemeAndLang();
  const [searchParams] = useSearchParams();
  const partnerParam = Number(searchParams.get('partner'));
  const isAr = lang === 'ar';
  const isStudent = user?.role === 'student';

  const [contacts, setContacts] = useState<InboxContact[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'student' | 'teacher'>('all');
  const [selectedContact, setSelectedContact] = useState<InboxContact | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);

  const loadContacts = () => {
    portalApi.getContacts().then((res) => {
      setContacts(res.contacts);
      if (partnerParam) {
        const matched = res.contacts.find((c) => c.id === partnerParam);
        if (matched) {
          setSelectedContact(matched);
          setMobileShowChat(true);
          return;
        }
      }
      if (!selectedContact && res.contacts.length > 0) {
        setSelectedContact(res.contacts[0]!);
      }
    });
  };

  useEffect(() => {
    loadContacts();
  }, []);

  useEffect(() => {
    if (!partnerParam || contacts.length === 0) return;
    const matched = contacts.find((c) => c.id === partnerParam);
    if (matched) {
      setSelectedContact(matched);
      setMobileShowChat(true);
    }
  }, [partnerParam, contacts.length]);

  useEffect(() => {
    if (!selectedContact) return;
    const contactId = selectedContact.id;
    portalApi.getMessages(contactId).then((res) => {
      setMessages(res.messages);
      setContacts((prev) =>
        prev.map((c) => (c.id === contactId ? { ...c, unread_count: 0 } : c))
      );
    });
  }, [selectedContact?.id]);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedContact || !draft.trim()) return;
    setSending(true);
    try {
      const res = await portalApi.sendMessage(selectedContact.id, draft.trim());
      setMessages((prev) => [...prev, res.message]);
      setDraft('');
      loadContacts();
    } finally {
      setSending(false);
    }
  };

  const filtered = contacts.filter((c) => {
    if (isStudent && c.role === 'student') return false;
    const matchesSearch = c.name.toLowerCase().includes(search.trim().toLowerCase());
    const matchesRole = roleFilter === 'all' || c.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const tabs = isStudent
    ? ([
        { id: 'all', ar: 'الكل', en: 'All' },
        { id: 'teacher', ar: 'المعلمون', en: 'Teachers' },
        { id: 'admin', ar: 'الإدارة والدعم', en: 'Admin' },
      ] as const)
    : ([
        { id: 'all', ar: 'الكل', en: 'All' },
        { id: 'teacher', ar: 'المعلمون', en: 'Teachers' },
        { id: 'student', ar: 'الطلاب', en: 'Students' },
        { id: 'admin', ar: 'الإدارة', en: 'Admin' },
      ] as const);

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <MessageSquare className="w-6 h-6 text-[#065F46] dark:text-emerald-400" />
              <span>{isAr ? 'صندوق الرسائل والتواصل' : 'Messages Inbox'}</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {isStudent
                ? isAr
                  ? 'تواصل مباشر مع معلمك وإدارة الأكاديمية'
                  : 'Direct messaging with your teacher and academy administration'
                : isAr
                ? 'تواصل مباشر بين المعلمين والطلاب وإدارة الأكاديمية'
                : 'Direct messaging between teachers, students, and administration'}
            </p>
          </div>
        </div>

        <Card className="overflow-hidden border border-slate-200 dark:border-slate-800 shadow-lg rounded-2xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 h-[calc(100vh-220px)] min-h-[500px] max-h-[680px]">
            {/* Contacts Sidebar */}
            <div
              className={`lg:col-span-4 h-full overflow-hidden border-e border-slate-200 dark:border-slate-800 flex flex-col bg-white dark:bg-slate-900/90 ${
                mobileShowChat ? 'hidden lg:flex' : 'flex'
              }`}
            >
              <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
                  <input
                    type="text"
                    placeholder={isAr ? 'ابحث عن معلم أو محادثة...' : 'Search contacts...'}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 ps-9 pe-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#065F46]"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setRoleFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                        roleFilter === tab.id
                          ? 'bg-[#065F46] text-white shadow-sm'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {isAr ? tab.ar : tab.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
                {filtered.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    {isAr ? 'لا توجد جهات اتصال مطابقة' : 'No matching contacts'}
                  </div>
                ) : (
                  filtered.map((c) => {
                    const active = selectedContact?.id === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setSelectedContact(c);
                          setMobileShowChat(true);
                        }}
                        className={`w-full text-start px-3.5 py-3 transition flex items-center gap-3 cursor-pointer ${
                          active
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 border-s-4 border-[#065F46]'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center font-extrabold text-sm shadow-sm ${avatarColor(
                            c.role
                          )}`}
                        >
                          {c.name.trim().charAt(0) || 'أ'}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                              {c.name}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-300 shrink-0 font-semibold">
                              {roleLabel(c.role, isAr)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 mt-0.5">
                            <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {c.last_message || (c.branch ?? (isAr ? 'ابدأ محادثة' : 'Start chat'))}
                            </span>
                            {c.unread_count > 0 && (
                              <span className="px-1.5 min-w-[20px] h-5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-extrabold inline-flex items-center justify-center shrink-0">
                                {c.unread_count}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Chat Thread Area */}
            <div
              className={`lg:col-span-8 h-full overflow-hidden flex flex-col bg-slate-50/70 dark:bg-slate-950/60 ${
                mobileShowChat ? 'flex' : 'hidden lg:flex'
              }`}
            >
              {!selectedContact ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-2 p-6">
                  <MessageSquare className="w-10 h-10 opacity-40" />
                  <span className="text-sm font-semibold">
                    {isAr ? 'اختر محادثة من القائمة لبدء التواصل' : 'Select a conversation'}
                  </span>
                </div>
              ) : (
                <>
                  {/* Chat Header */}
                  <div className="px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => setMobileShowChat(false)}
                        className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <div
                        className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center font-extrabold text-sm ${avatarColor(
                          selectedContact.role
                        )}`}
                      >
                        {selectedContact.name.trim().charAt(0) || 'أ'}
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
                          {selectedContact.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                          <span>{roleLabel(selectedContact.role, isAr)}</span>
                          {selectedContact.branch && <span>• {selectedContact.branch}</span>}
                        </div>
                      </div>
                    </div>
                    <Badge variant="emerald">{isAr ? 'متاح للمراسلة' : 'Available'}</Badge>
                  </div>

                  {/* Messages Feed */}
                  <div ref={feedRef} className="flex-1 overflow-y-auto p-4 space-y-3">
                    {messages.length === 0 ? (
                      <div className="text-center text-xs text-slate-400 py-16">
                        {isAr ? 'لا توجد رسائل بعد — ابدأ المحادثة الآن' : 'No messages yet — say hello!'}
                      </div>
                    ) : (
                      messages.map((m) => {
                        const isMine = m.sender_id === user?.id;
                        return (
                          <div
                            key={m.id}
                            className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                                isMine
                                  ? 'bg-[#065F46] text-white rounded-be-sm'
                                  : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200/80 dark:border-slate-700 rounded-bs-sm'
                              }`}
                            >
                              <p className="whitespace-pre-wrap leading-relaxed">
                                {renderMessageWithLinks(m.body, isMine)}
                              </p>
                              <div
                                className={`flex items-center justify-end gap-1 text-[10px] mt-1 ${
                                  isMine ? 'text-emerald-200' : 'text-slate-400'
                                }`}
                              >
                                <span>
                                  {new Date(m.created_at).toLocaleTimeString(
                                    isAr ? 'ar-EG' : 'en-US',
                                    { hour: '2-digit', minute: '2-digit' }
                                  )}
                                </span>
                                {isMine && <CheckCheck className="w-3.5 h-3.5" />}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Message Composer */}
                  <form
                    onSubmit={handleSend}
                    className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
                  >
                    <input
                      className="flex-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#065F46]"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={isAr ? 'اكتب رسالتك هنا...' : 'Type your message...'}
                    />
                    <Button
                      type="submit"
                      disabled={sending || !draft.trim()}
                      className="rounded-full px-5"
                    >
                      <Send className="w-4 h-4" />
                      <span>{isAr ? 'إرسال' : 'Send'}</span>
                    </Button>
                  </form>
                </>
              )}
            </div>
          </div>
        </Card>
      </div>
    </DashboardLayout>
  );
}
