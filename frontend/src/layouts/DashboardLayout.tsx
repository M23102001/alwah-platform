import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  Bell,
  BookOpen,
  Bot,
  Calendar,
  Clock,
  DollarSign,
  FileText,
  Globe,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Library,
  LogOut,
  Maximize2,
  Menu,
  MessageSquare,
  Moon,
  ScrollText,
  Send,
  Settings,
  Sun,
  Trophy,
  UserCircle2,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { useToast } from '../hooks/useToast';
import { AlwahLogo } from '../components/AlwahLogo';
import { adminApi } from '../services/admin.api';
import { aiApi, type AiChatTurn } from '../services/ai.api';
import { portalApi, type InboxContact } from '../services/portal.api';
import type { UserRole } from '../types';

interface NavItem {
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  titleAr: string;
  titleEn: string;
  items: NavItem[];
}

const NAV_GROUPS_BY_ROLE: Record<UserRole, NavGroup[]> = {
  admin: [
    {
      titleAr: 'الإدارة والتنظيم',
      titleEn: 'Management',
      items: [
        { to: '/admin', icon: LayoutDashboard },
        { to: '/admin/students', icon: GraduationCap },
        { to: '/admin/users', icon: Users },
        { to: '/admin/classes', icon: BookOpen },
        { to: '/calendar', icon: Calendar },
        { to: '/inbox', icon: MessageSquare },
      ],
    },
    {
      titleAr: 'القرآن والبرامج العلمية',
      titleEn: 'Quran & Academics',
      items: [
        { to: '/mushaf', icon: BookOpen },
        { to: '/ijazat', icon: ScrollText },
        { to: '/competitions', icon: Trophy },
        { to: '/admin/certificates', icon: Award },
        { to: '/admin/books', icon: Library },
        { to: '/class-reports', icon: FileText },
      ],
    },
    {
      titleAr: 'المالية والتقارير',
      titleEn: 'Finance & Reports',
      items: [
        { to: '/admin/finances', icon: DollarSign },
        { to: '/admin/expenses', icon: FileText },
        { to: '/admin/salaries', icon: Wallet },
        { to: '/admin/reports', icon: Trophy },
      ],
    },
    {
      titleAr: 'البوابات والذكاء الاصطناعي',
      titleEn: 'Portals & AI',
      items: [
        { to: '/teacher', icon: BookOpen },
        { to: '/teacher/timetable', icon: Clock },
        { to: '/teacher/sessions', icon: Video },
        { to: '/parent', icon: Users },
        { to: '/assistant', icon: Bot },
        { to: '/admin/bot-control', icon: Bot },
      ],
    },
    {
      titleAr: 'الحساب والدعم',
      titleEn: 'Account & Support',
      items: [
        { to: '/profile', icon: UserCircle2 },
        { to: '/help', icon: HelpCircle },
        { to: '/settings', icon: Settings },
      ],
    },
  ],
  teacher: [
    {
      titleAr: 'التدريس والحلقات',
      titleEn: 'Teaching & Classes',
      items: [
        { to: '/teacher', icon: LayoutDashboard },
        { to: '/teacher/students', icon: Users },
        { to: '/teacher/recitation', icon: BookOpen },
        { to: '/teacher/sessions', icon: Video },
        { to: '/teacher/timetable', icon: Clock },
        { to: '/calendar', icon: Calendar },
      ],
    },
    {
      titleAr: 'القرآن والتقارير',
      titleEn: 'Quran & Reports',
      items: [
        { to: '/mushaf', icon: BookOpen },
        { to: '/ijazat', icon: ScrollText },
        { to: '/competitions', icon: Trophy },
        { to: '/class-reports', icon: FileText },
        { to: '/teacher/salary', icon: Wallet },
      ],
    },
    {
      titleAr: 'التواصل والحساب',
      titleEn: 'Communication & Account',
      items: [
        { to: '/inbox', icon: MessageSquare },
        { to: '/assistant', icon: Bot },
        { to: '/profile', icon: UserCircle2 },
        { to: '/help', icon: HelpCircle },
        { to: '/settings', icon: Settings },
      ],
    },
  ],
  student: [
    {
      titleAr: 'الحفظ والحلقات',
      titleEn: 'Memorization & Classes',
      items: [
        { to: '/student', icon: LayoutDashboard },
        { to: '/student/schedule', icon: Clock },
        { to: '/student/sessions', icon: Video },
        { to: '/calendar', icon: Calendar },
        { to: '/class-reports', icon: FileText },
      ],
    },
    {
      titleAr: 'المصحف والمكتبة',
      titleEn: 'Mushaf & Library',
      items: [
        { to: '/mushaf', icon: BookOpen },
        { to: '/ijazat', icon: ScrollText },
        { to: '/competitions', icon: Trophy },
        { to: '/student/certificates', icon: Award },
        { to: '/student/library', icon: Library },
      ],
    },
    {
      titleAr: 'المساعد والحساب',
      titleEn: 'Assistant & Account',
      items: [
        { to: '/assistant', icon: Bot },
        { to: '/inbox', icon: MessageSquare },
        { to: '/profile', icon: UserCircle2 },
        { to: '/help', icon: HelpCircle },
        { to: '/settings', icon: Settings },
      ],
    },
  ],
  parent: [
    {
      titleAr: 'متابعة الأبناء',
      titleEn: 'Family Portal',
      items: [
        { to: '/parent', icon: LayoutDashboard },
        { to: '/inbox', icon: MessageSquare },
        { to: '/mushaf', icon: BookOpen },
        { to: '/ijazat', icon: ScrollText },
      ],
    },
    {
      titleAr: 'الحساب والدعم',
      titleEn: 'Account & Support',
      items: [
        { to: '/profile', icon: UserCircle2 },
        { to: '/help', icon: HelpCircle },
        { to: '/settings', icon: Settings },
      ],
    },
  ],
};

export function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { theme, lang, toggleTheme, toggleLang, dict } = useThemeAndLang();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<
    Array<{ id: number; type: string; title: string; message: string; is_read: number; created_at: string }>
  >([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadContacts, setUnreadContacts] = useState<InboxContact[]>([]);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const prevUnreadMsgRef = useRef<number | null>(null);
  const [botOpen, setBotOpen] = useState(false);
  const [botMessages, setBotMessages] = useState<AiChatTurn[]>([]);
  const [botInput, setBotInput] = useState('');
  const [botSending, setBotSending] = useState(false);
  const [botMode, setBotMode] = useState<'qa' | 'kids'>('qa');
  const [botPos, setBotPos] = useState<{ x: number; y: number } | null>(null);
  const botDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number; moved: boolean } | null>(null);

  const handleBotSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = botInput.trim();
    if (!trimmed || botSending) return;
    const nextHistory: AiChatTurn[] = [...botMessages, { role: 'user', text: trimmed }];
    setBotMessages(nextHistory);
    setBotInput('');
    setBotSending(true);
    try {
      const res = await aiApi.chat({ message: trimmed, lang, history: botMessages, mode: botMode });
      setBotMessages([...nextHistory, { role: 'model', text: res.reply }]);
    } catch (err) {
      setBotMessages([
        ...nextHistory,
        {
          role: 'model',
          text:
            err instanceof Error
              ? err.message
              : lang === 'ar'
              ? 'تعذر الاتصال بالمساعد حالياً، حاول بعد لحظة.'
              : 'Could not reach the assistant right now, please try again shortly.',
        },
      ]);
    } finally {
      setBotSending(false);
    }
  };

  useEffect(() => {
    if (!user) return;

    const fetchAllNotifications = () => {
      if (user.role === 'admin') {
        adminApi
          .getNotifications()
          .then((res) => {
            setNotifications(res.notifications);
            setUnreadCount(res.unread_count);
          })
          .catch(() => {});
      }

      portalApi
        .getContacts()
        .then((res) => {
          const withUnread = res.contacts.filter((c) => c.unread_count > 0);
          const totalMsgUnread = withUnread.reduce((sum, c) => sum + c.unread_count, 0);
          if (
            prevUnreadMsgRef.current !== null &&
            totalMsgUnread > prevUnreadMsgRef.current &&
            location.pathname !== '/inbox'
          ) {
            const latest = withUnread[0];
            showToast(
              latest
                ? lang === 'ar'
                  ? `رسالة جديدة من ${latest.name}`
                  : `New message from ${latest.name}`
                : lang === 'ar'
                ? 'لديك رسالة جديدة في صندوق الرسائل'
                : 'You have a new message',
              'info'
            );
          }
          prevUnreadMsgRef.current = totalMsgUnread;
          setUnreadContacts(withUnread);
          setUnreadMessagesCount(totalMsgUnread);
        })
        .catch(() => {});
    };

    fetchAllNotifications();
    const timer = window.setInterval(fetchAllNotifications, 20000);
    return () => window.clearInterval(timer);
  }, [user?.id, user?.role, location.pathname, lang, showToast]);

  if (!user) return null;
  const baseGroups = NAV_GROUPS_BY_ROLE[user.role];
  const navGroups =
    user.role === 'teacher' && user.can_collect_fees
      ? baseGroups.map((g, idx) =>
          idx === 1
            ? { ...g, items: [...g.items, { to: '/admin/finances', icon: DollarSign }] }
            : g
        )
      : baseGroups;

  const handleMarkAllRead = async () => {
    await adminApi.markNotificationsRead();
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-[#FAF8F4] dark:bg-[#060E0B] transition-colors">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 start-0 z-40 w-[264px] bg-white dark:bg-[#08130F] border-e border-black/8 dark:border-emerald-200/10 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 shadow-2xl lg:shadow-none ${
          sidebarOpen ? 'translate-x-0' : lang === 'ar' ? 'translate-x-full lg:translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="px-5 py-4 border-b border-black/6 dark:border-emerald-200/10 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="ring-1 ring-[#C9A14A]/35 rounded-xl p-0.5 bg-[#064E3B]/5 dark:bg-[#064E3B]/30 shrink-0">
              <AlwahLogo size={38} />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-base text-[#064E3B] dark:text-[#E6C574] leading-tight truncate">
                {dict.brand}
              </div>
              <div className="text-[11px] text-[#5E6D67] dark:text-[#8FA39B] font-medium truncate">
                {dict.subtitle}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {navGroups.map((group) => (
            <div key={group.titleEn} className="space-y-1">
              <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#8C9A94] dark:text-[#C9A14A]/70">
                {lang === 'ar' ? group.titleAr : group.titleEn}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={`relative flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition-all ${
                      active
                        ? 'bg-[#065F46] dark:bg-[#0D7A5B]/25 text-white dark:text-[#E6C574] shadow-xs dark:ring-1 dark:ring-[#C9A14A]/35 font-semibold'
                        : 'text-[#3C4B45] dark:text-[#A9B9B2] hover:bg-black/4 dark:hover:bg-white/5 hover:text-[#0F1B17] dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <span className="absolute start-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-full bg-[#D4B05F]" />
                    )}
                    <Icon className={`w-[17px] h-[17px] shrink-0 ${active ? 'text-[#E6C574]' : 'opacity-75'}`} />
                    <span className="flex-1 truncate">{dict.nav[item.to] ?? item.to}</span>
                    {item.to === '/inbox' && unreadMessagesCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold tabular-nums">
                        {unreadMessagesCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-3.5 border-t border-black/6 dark:border-emerald-200/10 space-y-2.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#F4F0E8] dark:bg-[#10201A] border border-black/6 dark:border-emerald-200/12 text-xs font-medium text-[#0F1B17] dark:text-[#E9E6DD] hover:bg-[#EAE4D8] dark:hover:bg-[#162C24] cursor-pointer transition"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-[#E6C574]" /> : <Moon className="w-3.5 h-3.5 text-[#065F46]" />}
              <span>{theme === 'dark' ? dict.lightMode : dict.darkMode}</span>
            </button>
            <button
              type="button"
              onClick={toggleLang}
              className="px-3 py-2 rounded-xl bg-[#F4F0E8] dark:bg-[#10201A] border border-black/6 dark:border-emerald-200/12 text-xs font-semibold text-[#0F1B17] dark:text-[#E9E6DD] hover:bg-[#EAE4D8] dark:hover:bg-[#162C24] cursor-pointer flex items-center gap-1 transition"
            >
              <Globe className="w-3.5 h-3.5 text-[#065F46] dark:text-[#E6C574]" />
              <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 rounded-xl bg-[#F7F4ED] dark:bg-[#0E1E18] p-2.5 border border-black/6 dark:border-emerald-200/10">
            <div className="w-9 h-9 rounded-lg bg-[#065F46] text-[#E6C574] flex items-center justify-center text-sm font-bold shrink-0">
              {user.name.trim().charAt(0) || 'أ'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-[#0F1B17] dark:text-[#F3F1EA] truncate">{user.name}</div>
              <div className="text-[10px] text-[#5E6D67] dark:text-[#8FA39B] font-medium">
                {user.role === 'admin'
                  ? dict.adminRole
                  : user.role === 'teacher'
                  ? dict.teacherRole
                  : dict.studentRole}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{dict.logout}</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-20 bg-[#FAF8F4]/90 dark:bg-[#060E0B]/88 backdrop-blur-xl border-b border-black/6 dark:border-emerald-200/10 px-4 sm:px-6 py-3 flex items-center justify-between lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-xl border border-black/10 dark:border-emerald-200/15 bg-white dark:bg-[#0D1C17] text-[#0F1B17] dark:text-[#E9E6DD] cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-bold text-sm text-[#064E3B] dark:text-[#E6C574]">{dict.brand}</span>
          <div className="flex items-center gap-1.5">
            <Link
              to="/inbox"
              className="relative p-2 rounded-xl border border-black/10 dark:border-emerald-200/15 bg-white dark:bg-[#0D1C17] text-[#0F1B17] dark:text-[#E9E6DD]"
              title={lang === 'ar' ? 'صندوق الرسائل' : 'Inbox'}
            >
              <MessageSquare className="w-4 h-4 text-[#065F46] dark:text-[#E6C574]" />
              {unreadMessagesCount > 0 && (
                <span className="absolute -top-1 -end-1 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadMessagesCount}
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative p-2 rounded-xl border border-black/10 dark:border-emerald-200/15 bg-white dark:bg-[#0D1C17] text-[#0F1B17] dark:text-[#E9E6DD] cursor-pointer"
              title={lang === 'ar' ? 'الإشعارات' : 'Notifications'}
            >
              <Bell className="w-4 h-4" />
              {(unreadMessagesCount + (user.role === 'admin' ? unreadCount : 0)) > 0 && (
                <span className="absolute -top-1 -end-1 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadMessagesCount + (user.role === 'admin' ? unreadCount : 0)}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-black/10 dark:border-emerald-200/15 bg-white dark:bg-[#0D1C17] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#E6C574]" /> : <Moon className="w-4 h-4 text-[#065F46]" />}
            </button>
          </div>
        </header>

        <div className="no-print hidden lg:flex items-center justify-between px-8 py-3 sticky top-0 z-20 bg-[#FAF8F4]/82 dark:bg-[#060E0B]/80 backdrop-blur-xl border-b border-black/6 dark:border-emerald-200/10">
          <div className="flex items-center gap-2.5 text-sm font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
            <span className="w-2 h-2 rounded-full bg-[#C9A14A]" />
            <span>{dict.nav[location.pathname] ?? dict.brand}</span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              to="/inbox"
              className="relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-black/8 dark:border-emerald-200/12 bg-white dark:bg-[#0D1C17] text-xs font-semibold text-[#3C4B45] dark:text-[#D9E0DC] hover:border-[#C9A14A]/45 transition"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#065F46] dark:text-[#E6C574]" />
              <span>{lang === 'ar' ? 'الرسائل' : 'Inbox'}</span>
              {unreadMessagesCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold tabular-nums">
                  {unreadMessagesCount}
                </span>
              )}
            </Link>
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-black/8 dark:border-emerald-200/12 bg-white dark:bg-[#0D1C17] text-xs font-semibold text-[#3C4B45] dark:text-[#D9E0DC] hover:border-[#C9A14A]/45 transition cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5 text-[#065F46] dark:text-[#E6C574]" />
              <span>{lang === 'ar' ? 'الإشعارات' : 'Alerts'}</span>
              {(unreadMessagesCount + (user.role === 'admin' ? unreadCount : 0)) > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold tabular-nums">
                  {unreadMessagesCount + (user.role === 'admin' ? unreadCount : 0)}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-black/8 dark:border-emerald-200/12 bg-white dark:bg-[#0D1C17] text-[#3C4B45] dark:text-[#E6C574] hover:border-[#C9A14A]/45 transition cursor-pointer"
              title={theme === 'dark' ? dict.lightMode : dict.darkMode}
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-black/8 dark:border-emerald-200/12 bg-white dark:bg-[#0D1C17] text-xs font-semibold text-[#3C4B45] dark:text-[#D9E0DC] hover:border-[#C9A14A]/45 transition cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-[#065F46] dark:text-[#E6C574]" />
              <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 ps-1.5 pe-3 py-1 rounded-full border border-black/8 dark:border-emerald-200/15 bg-white dark:bg-[#0D1C17] text-xs font-semibold text-[#0F1B17] dark:text-[#F3F1EA] hover:border-[#C9A14A]/45 transition"
            >
              <span className="w-6 h-6 rounded-full bg-[#065F46] text-[#E6C574] flex items-center justify-center text-[10px] font-bold">
                {user.name.trim().charAt(0) || 'أ'}
              </span>
              <span className="max-w-[120px] truncate">{user.name}</span>
            </Link>
          </div>
        </div>

        {notifOpen && (
          <div className="no-print mx-4 sm:mx-6 lg:mx-8 mt-3 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 shadow-lg p-4 space-y-4">
            {/* Message Notifications (All Roles) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="font-extrabold text-sm text-[#065F46] dark:text-emerald-400 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4" />
                  <span>
                    {lang === 'ar'
                      ? `إشعارات الرسائل (${unreadMessagesCount} غير مقروء)`
                      : `Message Notifications (${unreadMessagesCount} unread)`}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <Link
                    to="/inbox"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs font-bold text-[#065F46] dark:text-emerald-400 hover:underline"
                  >
                    {lang === 'ar' ? 'فتح صندوق الرسائل' : 'Open Inbox'}
                  </Link>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {unreadContacts.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {lang === 'ar' ? 'لا توجد رسائل جديدة غير مقروءة.' : 'No unread messages.'}
                </p>
              ) : (
                <div className="max-h-56 overflow-y-auto space-y-2">
                  {unreadContacts.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate(`/inbox?partner=${c.id}`);
                      }}
                      className="w-full text-start p-3 rounded-xl border bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/40 transition cursor-pointer flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-extrabold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                          <span>{c.name}</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/80 dark:bg-slate-800 text-[#065F46] dark:text-emerald-300">
                            {c.role === 'admin'
                              ? lang === 'ar' ? 'الإدارة' : 'Admin'
                              : c.role === 'teacher'
                              ? lang === 'ar' ? 'معلم' : 'Teacher'
                              : lang === 'ar' ? 'طالب' : 'Student'}
                          </span>
                        </div>
                        {c.last_message && (
                          <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                            {c.last_message}
                          </div>
                        )}
                      </div>
                      <span className="shrink-0 px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-extrabold">
                        {c.unread_count}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Admin Registration & Placement Notifications */}
            {user.role === 'admin' && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-extrabold text-sm text-[#065F46] dark:text-emerald-400">
                    {lang === 'ar'
                      ? `إشعارات التسجيل وتقييمات تحديد المستوى (${unreadCount} غير مقروء)`
                      : `Registration & Placement Notifications (${unreadCount} unread)`}
                  </div>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-xs font-bold text-[#065F46] dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      {lang === 'ar' ? 'تحديد الكل كمقروء' : 'Mark all as read'}
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-500">{lang === 'ar' ? 'لا توجد إشعارات حتى الآن.' : 'No notifications yet.'}</p>
                ) : (
                  <div className="max-h-56 overflow-y-auto space-y-2">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`p-3 rounded-xl border text-xs ${
                          n.is_read === 0
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                            : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-700'
                        }`}
                      >
                        <div className="font-extrabold text-slate-900 dark:text-white">{n.title}</div>
                        <div className="text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-24">{children}</main>
      </div>

      {/* Compact Draggable Floating AI Assistant Button */}
      {location.pathname !== '/assistant' && (
        <button
          type="button"
          title={lang === 'ar' ? 'اسأل ألواح AI (اسحب للتحريك)' : 'Ask Alwah AI (Drag to move)'}
          style={
            botPos
              ? { left: `${botPos.x}px`, top: `${botPos.y}px`, touchAction: 'none' }
              : { bottom: '20px', left: '12px', touchAction: 'none' }
          }
          onPointerDown={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            botDragRef.current = {
              startX: e.clientX,
              startY: e.clientY,
              origX: rect.left,
              origY: rect.top,
              moved: false,
            };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const d = botDragRef.current;
            if (!d) return;
            const dx = e.clientX - d.startX;
            const dy = e.clientY - d.startY;
            if (Math.abs(dx) > 5 || Math.abs(dy) > 5) d.moved = true;
            if (d.moved) {
              const maxX = window.innerWidth - 48;
              const maxY = window.innerHeight - 48;
              setBotPos({
                x: Math.max(8, Math.min(maxX, d.origX + dx)),
                y: Math.max(8, Math.min(maxY, d.origY + dy)),
              });
            }
          }}
          onPointerUp={() => {
            const wasMoved = botDragRef.current?.moved;
            botDragRef.current = null;
            if (!wasMoved) {
              setBotOpen((v) => !v);
            }
          }}
          className="no-print fixed z-40 w-11 h-11 rounded-full text-white alwah-bot-fab shadow-lg opacity-80 hover:opacity-100 hover:scale-110 transition-all flex items-center justify-center cursor-grab active:cursor-grabbing border border-amber-300/60"
        >
          <Bot className="w-5 h-5 text-amber-200" />
        </button>
      )}

      {/* Compact Mini AI Chat Popup */}
      {location.pathname !== '/assistant' && botOpen && (
        <div
          className="no-print fixed bottom-16 left-3 sm:left-5 z-50 w-[calc(100vw-24px)] sm:w-96 h-[420px] rounded-2xl border border-emerald-700/60 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden"
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
        >
          <div className="px-3.5 py-2.5 bg-[#065F46] text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-extrabold text-sm">
              <Bot className="w-4 h-4 text-amber-300" />
              <span>{lang === 'ar' ? 'مساعد ألواح الذكي' : 'Alwah AI'}</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setBotMode((m) => (m === 'qa' ? 'kids' : 'qa'))}
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer transition ${
                  botMode === 'kids' ? 'bg-amber-400 text-slate-950' : 'bg-white/15 text-emerald-100 hover:bg-white/25'
                }`}
                title={lang === 'ar' ? 'التبديل إلى وضع الأطفال والأعاجم' : 'Toggle Kids & Non-Native mode'}
              >
                {botMode === 'kids' ? (lang === 'ar' ? 'أطفال وأعاجم' : 'Kids') : lang === 'ar' ? 'عام' : 'General'}
              </button>
              {botMessages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setBotMessages([])}
                  className="px-1.5 py-0.5 rounded-lg hover:bg-white/15 text-[10px] text-emerald-100 cursor-pointer"
                  title={lang === 'ar' ? 'محادثة جديدة' : 'New chat'}
                >
                  {lang === 'ar' ? 'مسح' : 'Clear'}
                </button>
              )}
              <Link
                to="/assistant"
                onClick={() => setBotOpen(false)}
                title={lang === 'ar' ? 'فتح في صفحة كاملة' : 'Full page'}
                className="p-1 rounded-lg hover:bg-white/15 text-emerald-100"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setBotOpen(false)}
                className="p-1 rounded-lg hover:bg-white/15 text-emerald-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
            {botMessages.length === 0 && (
              <div className="text-center text-slate-400 py-10 px-2">
                {botMode === 'kids'
                  ? lang === 'ar'
                    ? 'وضع الأطفال والأعاجم: اسألني عن قصة سورة، معنى كلمة، أو حركة تشكيل!'
                    : 'Kids & Non-Native mode: ask about a Surah story, Arabic word, or vowel mark!'
                  : lang === 'ar'
                  ? 'اسألني عن معنى آية، حكم تجويد، أو خطة مراجعة...'
                  : 'Ask me about an Ayah, Tajweed rule, or revision plan...'}
              </div>
            )}
            {botMessages.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3 py-2 whitespace-pre-wrap leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#065F46] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {m.role === 'model'
                    ? m.text.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
                        part.startsWith('**') && part.endsWith('**') ? (
                          <strong key={j} className="font-extrabold text-[#065F46] dark:text-amber-300">
                            {part.slice(2, -2)}
                          </strong>
                        ) : (
                          <span key={j}>{part}</span>
                        )
                      )
                    : m.text}
                </div>
              </div>
            ))}
            {botSending && (
              <div className="text-[11px] text-slate-400">
                {lang === 'ar' ? 'جاري التفكير...' : 'Thinking...'}
              </div>
            )}
          </div>

          <form
            onSubmit={handleBotSend}
            className="p-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center gap-1.5"
          >
            <input
              value={botInput}
              onChange={(e) => setBotInput(e.target.value)}
              placeholder={lang === 'ar' ? 'اكتب سؤالك...' : 'Type a question...'}
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#065F46]"
            />
            <button
              type="submit"
              disabled={botSending || !botInput.trim()}
              className="p-2 rounded-xl bg-[#065F46] text-white disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
