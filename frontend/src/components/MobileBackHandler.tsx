import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { Button, Card } from './ui';
import { useThemeAndLang } from '../hooks/useThemeAndLang';

const ROOT_PATHS = new Set(['/', '/login', '/admin', '/teacher', '/student']);

export function MobileBackHandler() {
  const location = useLocation();
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [showExitModal, setShowExitModal] = useState(false);
  const allowingExitRef = useRef(false);

  const isRootRoute = ROOT_PATHS.has(location.pathname);

  useEffect(() => {
    if (!isRootRoute) return;

    const currentState = window.history.state as { alwahRootGuard?: boolean } | null;
    if (!currentState?.alwahRootGuard) {
      window.history.pushState({ alwahRootGuard: true }, '', window.location.href);
    }
  }, [isRootRoute, location.pathname]);

  useEffect(() => {
    const onPopState = () => {
      if (allowingExitRef.current) {
        allowingExitRef.current = false;
        return;
      }

      if (ROOT_PATHS.has(window.location.pathname)) {
        // Re-push sentinel immediately so user stays in app until they confirm exit
        window.history.pushState({ alwahRootGuard: true }, '', window.location.href);
        setShowExitModal(true);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  if (!showExitModal) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <Card className="w-full max-w-sm p-6 space-y-4 text-center">
        <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950 text-[#D97706] flex items-center justify-center mx-auto">
          <LogOut className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
          {isAr ? 'هل أنت متأكد من الخروج؟' : 'Are you sure you want to exit?'}
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {isAr
            ? 'أنت على الصفحة الرئيسية لتطبيق ألواح. هل تريد الخروج من التطبيق؟'
            : 'You are on the home screen of Alwah. Do you want to leave the app?'}
        </p>
        <div className="grid grid-cols-2 gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setShowExitModal(false)}
          >
            {isAr ? 'البقاء في التطبيق' : 'Stay'}
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={() => {
              setShowExitModal(false);
              allowingExitRef.current = true;
              window.history.go(-2);
            }}
          >
            {isAr ? 'نعم، خروج' : 'Yes, Exit'}
          </Button>
        </div>
      </Card>
    </div>
  );
}
