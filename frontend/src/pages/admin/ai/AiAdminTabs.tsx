import { Link, useLocation } from 'react-router-dom';
import { Bot, Boxes, Gauge, Layers, Route, Server } from 'lucide-react';
import { useThemeAndLang } from '../../../hooks/useThemeAndLang';

const TABS = [
  { to: '/admin/ai-providers', icon: Server, ar: 'الخدمات والمفاتيح', en: 'Providers & keys' },
  { to: '/admin/ai-models', icon: Boxes, ar: 'النماذج', en: 'Models' },
  { to: '/admin/ai-routing', icon: Route, ar: 'التوجيه والتحويل', en: 'Routing & failover' },
  { to: '/admin/ai-usage', icon: Gauge, ar: 'الاستهلاك والجودة', en: 'Usage & quality' },
  { to: '/admin/ai-components', icon: Layers, ar: 'معرض المكونات', en: 'Component lab' },
  { to: '/admin/bot-control', icon: Bot, ar: 'إدارة البوت', en: 'Bot control' },
];

export function AiAdminTabs() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const { pathname } = useLocation();

  return (
    <nav
      className="grid grid-cols-2 gap-1 rounded-2xl border border-black/8 bg-white/70 p-1 backdrop-blur dark:border-emerald-200/12 dark:bg-[#0B1713]/80 sm:flex"
      aria-label={isAr ? 'أقسام إدارة الذكاء الاصطناعي' : 'AI management sections'}
    >
      {TABS.map((tab) => {
        const active = pathname === tab.to;
        const Icon = tab.icon;
        return (
          <Link
            key={tab.to}
            to={tab.to}
            aria-current={active ? 'page' : undefined}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-semibold transition sm:flex-1 sm:gap-2 sm:px-3 sm:text-sm ${
              active
                ? 'bg-[#065F46] text-white shadow-sm dark:bg-[#0D7A5B]'
                : 'text-[#3C4B45] hover:bg-black/5 dark:text-[#B8C7C0] dark:hover:bg-white/5'
            }`}
          >
            <Icon className="h-4 w-4" />
            {isAr ? tab.ar : tab.en}
          </Link>
        );
      })}
    </nav>
  );
}
