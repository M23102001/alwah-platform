import { useEffect, useState } from 'react';
import { AlwahLogo } from './AlwahLogo';

export function SplashScreen() {
  const [visible, setVisible] = useState(() => {
    try {
      return !sessionStorage.getItem('alwah_splash_shown');
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => {
      setVisible(false);
      try {
        sessionStorage.setItem('alwah_splash_shown', '1');
      } catch {
        // ignore
      }
    }, 1100);
    return () => clearTimeout(timer);
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-[100] islamic-pattern-bg flex flex-col items-center justify-center p-6 text-center text-white select-none"
      dir="rtl"
    >
      <div className="flex flex-col items-center gap-4 animate-fade-in">
        <AlwahLogo size={104} />
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
          أكاديمية أَلْوَاح
        </h1>
        <p className="text-sm sm:text-base font-bold text-amber-300">
          الجمعية الشرعية — رحلة علم تبدأ من الجذور وتستمر بلا حدود
        </p>
      </div>
    </div>
  );
}
