import { useId, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { AlwahLogo } from './AlwahLogo';
import { useThemeAndLang } from '../hooks/useThemeAndLang';

interface AcademyBannerProps {
  variant: 'hero' | 'plate';
  collapsed?: boolean;
  to?: string;
}

/** Decorative geometric lattice — pure SVG, no image request, no external asset. */
function Arabesque({ id }: { id: string }) {
  return (
    <svg className="alwah-banner-pattern" aria-hidden="true" focusable="false">
      <defs>
        <pattern id={id} width="64" height="64" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M32 2 L62 32 L32 62 L2 32 Z" fill="none" stroke="currentColor" strokeWidth="0.7" />
          <path d="M32 14 L50 32 L32 50 L14 32 Z" fill="none" stroke="currentColor" strokeWidth="0.5" />
          <circle cx="32" cy="32" r="4.5" fill="none" stroke="currentColor" strokeWidth="0.5" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

function useHijriDate(isAr: boolean): string {
  return useMemo(() => {
    const now = new Date();
    try {
      if (isAr) {
        return now.toLocaleDateString('ar-SA-u-ca-islamic-umalqura', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        });
      }
      return now.toLocaleDateString('en-GB-u-ca-islamic-umalqura', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    } catch {
      return now.toLocaleDateString(isAr ? 'ar-EG' : 'en-GB');
    }
  }, [isAr]);
}

function useGregorianDate(isAr: boolean): string {
  return useMemo(
    () =>
      new Date().toLocaleDateString(isAr ? 'ar-EG' : 'en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    [isAr]
  );
}

export function AcademyBanner({ variant, collapsed = false, to }: AcademyBannerProps) {
  const { lang, dict } = useThemeAndLang();
  const isAr = lang === 'ar';
  const patternId = `alwah-arabesque-${useId().replace(/:/g, '')}`;
  const hijri = useHijriDate(isAr);
  const gregorian = useGregorianDate(isAr);

  const tagline = isAr
    ? 'منصة متكاملة لتحفيظ القرآن الكريم والعلوم الشرعية'
    : 'An integrated platform for Quran memorisation and Islamic sciences';

  if (variant === 'plate') {
    return (
      <Link
        to={to ?? '/'}
        className={`alwah-academy-plate group ${collapsed ? 'alwah-academy-plate-collapsed' : ''}`}
        aria-label={dict.brand}
      >
        <Arabesque id={patternId} />
        <span className="alwah-academy-plate-logo">
          <AlwahLogo size={collapsed ? 34 : 40} />
        </span>
        {!collapsed && (
          <span className="relative min-w-0">
            <span className="alwah-academy-name block truncate">{dict.brand}</span>
            <span className="mt-0.5 block truncate text-[10px] font-semibold text-emerald-100/70">
              {isAr ? 'الجمعية الشرعية' : 'Al-Jamiyyah Al-Shariyyah'}
            </span>
          </span>
        )}
        <span className="alwah-academy-plate-sheen" aria-hidden="true" />
      </Link>
    );
  }

  return (
    <section className="alwah-academy-hero" aria-label={dict.brand}>
      <Arabesque id={patternId} />
      <span className="alwah-academy-hero-glow" aria-hidden="true" />

      <div className="relative flex flex-wrap items-center gap-4 sm:gap-5">
        <div className="alwah-academy-hero-logo">
          <AlwahLogo size={64} />
        </div>

        <div className="min-w-0 flex-1 lg:flex-none">
          <div className="alwah-academy-kicker">
            <Sparkles className="h-3 w-3" />
            {isAr ? 'الجمعية الشرعية · رحلة علم بلا حدود' : 'Al-Jamyiah Al-Shariyyah · A journey without limits'}
          </div>
          <h1 className="alwah-academy-hero-title">{dict.brand}</h1>
          <p className="mt-1 max-w-xl text-[11.5px] font-medium leading-6 text-emerald-50/75 sm:text-[12.5px]">
            {tagline}
          </p>
        </div>

        <div className="alwah-academy-verse hidden flex-1 lg:flex">
          <span className="alwah-academy-verse-text">
            {isAr ? '﴿وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا﴾' : '﴿And recite the Qur’an with measured recitation﴾'}
          </span>
          <span className="alwah-academy-verse-ref">{isAr ? 'المزمل ٤' : 'Al-Muzzammil 4'}</span>
        </div>

        <div className="flex w-full shrink-0 flex-col items-start gap-1.5 sm:w-auto sm:items-end">
          <span className="alwah-academy-date" title={gregorian}>
            {hijri}
          </span>
          <span className="text-[10.5px] font-semibold text-emerald-100/60">{gregorian}</span>
        </div>
      </div>

      <div className="alwah-academy-hairline" aria-hidden="true" />
    </section>
  );
}
