import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Bot,
  Calendar,
  DollarSign,
  Globe,
  GraduationCap,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Moon,
  Sun,
  Trophy,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { AlwahLogo } from '../components/AlwahLogo';
import type { UserRole } from '../types';

interface NavItem {
  to: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_BY_ROLE: Record<UserRole, NavItem[]> = {
  admin: [
    { to: '/admin', icon: LayoutDashboard },
    { to: '/admin/users', icon: Users },
    { to: '/admin/classes', icon: GraduationCap },
    { to: '/admin/finances', icon: DollarSign },
    { to: '/admin/salaries', icon: Wallet },
    { to: '/admin/reports', icon: Trophy },
    { to: '/competitions', icon: Award },
    { to: '/admin/certificates', icon: Award },
    { to: '/admin/books', icon: Library },
    { to: '/mushaf', icon: BookOpen },
    { to: '/teacher', icon: BookOpen },
    { to: '/assistant', icon: Bot },
  ],
  teacher: [
    { to: '/teacher', icon: LayoutDashboard },
    { to: '/teacher/students', icon: Users },
    { to: '/teacher/recitation', icon: BookOpen },
    { to: '/teacher/sessions', icon: Video },
    { to: '/mushaf', icon: BookOpen },
    { to: '/competitions', icon: Trophy },
    { to: '/assistant', icon: Bot },
  ],
  student: [
    { to: '/student', icon: LayoutDashboard },
    { to: '/student/schedule', icon: Calendar },
    { to: '/student/sessions', icon: Video },
    { to: '/competitions', icon: Trophy },
    { to: '/student/certificates', icon: Award },
    { to: '/student/library', icon: Library },
    { to: '/mushaf', icon: BookOpen },
    { to: '/assistant', icon: Bot },
  ],
};

export function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { theme, lang, toggleTheme, toggleLang, dict } = useThemeAndLang();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!user) return null;
  const navItems = NAV_BY_ROLE[user.role];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-transparent transition-colors">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`no-print fixed inset-y-0 start-0 z-40 w-68 bg-white dark:bg-slate-900 border-e border-slate-200/80 dark:border-slate-800 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : lang === 'ar' ? 'translate-x-full lg:translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlwahLogo size={42} />
            <div>
              <div className="font-extrabold text-lg text-[#065F46] dark:text-emerald-400 leading-tight">
                {dict.brand}
              </div>
              <div className="text-xs text-[#D97706] font-semibold">{dict.subtitle}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-slate-400 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                  active
                    ? 'bg-[#065F46] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{dict.nav[item.to] ?? item.to}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{theme === 'dark' ? dict.lightMode : dict.darkMode}</span>
            </button>
            <button
              type="button"
              onClick={toggleLang}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer flex items-center gap-1"
            >
              <Globe className="w-3.5 h-3.5 text-[#065F46] dark:text-emerald-400" />
              <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3 border border-slate-200/60 dark:border-slate-700">
            <div className="text-sm font-bold text-slate-900 dark:text-white truncate">{user.name}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {user.role === 'admin'
                ? dict.adminRole
                : user.role === 'teacher'
                ? dict.teacherRole
                : dict.studentRole}
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{dict.logout}</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-20 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 py-3.5 flex items-center justify-between lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-extrabold text-[#065F46] dark:text-emerald-400">{dict.brand}</span>
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-24">{children}</main>
      </div>

      {/* Prominent Floating AI Assistant Button */}
      {location.pathname !== '/assistant' && (
        <Link
          to="/assistant"
          className="no-print fixed bottom-6 end-6 z-40 inline-flex items-center gap-2.5 px-5 py-3.5 rounded-2xl text-white font-extrabold text-sm alwah-bot-fab shadow-xl hover:scale-105 transition-transform"
        >
          <Bot className="w-5 h-5 text-amber-200" />
          <span>{lang === 'ar' ? 'اسأل ألواح AI' : 'Ask Alwah AI'}</span>
        </Link>
      )}
    </div>
  );
}
