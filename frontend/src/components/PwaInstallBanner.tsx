import { useEffect, useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { Button } from './ui';
import { useThemeAndLang } from '../hooks/useThemeAndLang';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const INSTALLED_KEY = 'alwah_pwa_installed';
const DISMISSED_KEY = 'alwah_pwa_dismissed_at';

function isStandaloneMode(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as { standalone?: boolean }).standalone === true
  );
}

export function PwaInstallBanner() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    if (isStandaloneMode() || localStorage.getItem(INSTALLED_KEY) === '1') {
      return;
    }

    const dismissedAt = Number(localStorage.getItem(DISMISSED_KEY) || '0');
    const recentlyDismissed = dismissedAt > 0 && Date.now() - dismissedAt < 1000 * 60 * 60 * 12;

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua) && !('MSStream' in window);
    setIsIos(iosDevice);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (!recentlyDismissed) {
        setShowBanner(true);
      }
    };

    const onAppInstalled = () => {
      localStorage.setItem(INSTALLED_KEY, '1');
      setShowBanner(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    // Show banner on mobile/iOS even before beforeinstallprompt fires if not dismissed
    if (iosDevice && !recentlyDismissed) {
      setShowBanner(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (!showBanner) return null;

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        localStorage.setItem(INSTALLED_KEY, '1');
        setShowBanner(false);
      }
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    setShowBanner(false);
  };

  return (
    <div className="alwah-pwa-banner no-print fixed top-3 inset-x-3 sm:inset-x-auto sm:start-4 sm:top-4 z-50 sm:max-w-sm">
      <div className="rounded-2xl bg-[#065F46] text-white shadow-xl border border-emerald-400/30 p-4 flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
          <Smartphone className="w-5 h-5 text-amber-300" />
        </div>
        <div className="flex-1 min-w-0 space-y-2">
          <div className="font-bold text-sm">
            {isAr ? 'تثبيت تطبيق أَلْوَاح على هاتفك' : 'Install Alwah App'}
          </div>
          <p className="text-xs text-emerald-100 leading-relaxed">
            {isIos && !deferredPrompt
              ? isAr
                ? 'اضغط على زر المشاركة (Share) في المتصفح ثم اختر "إضافة إلى الشاشة الرئيسية".'
                : 'Tap Share in Safari and select "Add to Home Screen".'
              : isAr
                ? 'ثبّت المنصة كتطبيق سريع على هاتفك وتابع حفظك بسهولة.'
                : 'Install Alwah as a fast app on your phone for quick access.'}
          </p>
          {deferredPrompt && (
            <Button
              type="button"
              variant="gold"
              size="sm"
              onClick={handleInstall}
              className="w-full"
            >
              <Download className="w-4 h-4" />
              {isAr ? 'تثبيت التطبيق الآن' : 'Install App Now'}
            </Button>
          )}
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          className="text-emerald-200 hover:text-white cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
