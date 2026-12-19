import { useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import { quranApi, type SurahDetail } from '../services/quran.api';
import type { SurahMeta } from '../types';
import { SearchableSurahSelect } from './SearchableSurahSelect';
import { Button, Skeleton } from './ui';

export function MushafReader({
  surahNumber,
  fromAyah,
  toAyah,
  surahs,
  onSurahChange,
  compact = false,
}: {
  surahNumber: number;
  fromAyah?: number | null;
  toAyah?: number | null;
  surahs?: SurahMeta[];
  onSurahChange?: (nextSurah: number) => void;
  compact?: boolean;
}) {
  const [surahList, setSurahList] = useState<SurahMeta[]>(surahs ?? []);
  const [currentSurah, setCurrentSurah] = useState<number>(surahNumber);
  const [detail, setDetail] = useState<SurahDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [fontSize, setFontSize] = useState<number>(compact ? 22 : 26);
  const highlightRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    setCurrentSurah(surahNumber);
  }, [surahNumber]);

  useEffect(() => {
    if (surahs && surahs.length > 0) {
      setSurahList(surahs);
      return;
    }
    quranApi.listSurahs().then((r) => setSurahList(r.surahs)).catch(() => {});
  }, [surahs]);

  useEffect(() => {
    setLoading(true);
    quranApi
      .getSurah(currentSurah)
      .then((res) => setDetail(res.surah))
      .finally(() => setLoading(false));
  }, [currentSurah]);

  useEffect(() => {
    if (!loading && highlightRef.current) {
      highlightRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [loading, currentSurah, fromAyah]);

  const handleSelectSurah = (num: number | null) => {
    if (!num) return;
    setCurrentSurah(num);
    onSurahChange?.(num);
  };

  return (
    <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-[#FFFDF7] dark:bg-[#09151F] overflow-hidden shadow-sm">
      <div className="p-3 sm:p-4 bg-emerald-50/80 dark:bg-emerald-950/50 border-b border-emerald-200/80 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-[200px] flex-1">
          <BookOpen className="w-5 h-5 text-[#065F46] dark:text-emerald-400 shrink-0" />
          <div className="flex-1 max-w-xs">
            <SearchableSurahSelect
              surahs={surahList}
              value={currentSurah}
              onChange={handleSelectSurah}
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={currentSurah <= 1}
            onClick={() => handleSelectSurah(currentSurah - 1)}
            title="السورة السابقة"
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={currentSurah >= 114}
            onClick={() => handleSelectSurah(currentSurah + 1)}
            title="السورة التالية"
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setFontSize((s) => Math.max(16, s - 2))}
            title="تصغير الخط"
          >
            <Minus className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setFontSize((s) => Math.min(38, s + 2))}
            title="تكبير الخط"
          >
            <Plus className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      <div
        className={`p-4 sm:p-6 overflow-y-auto ${compact ? 'max-h-[380px]' : 'max-h-[70vh]'}`}
        dir="rtl"
      >
        {loading || !detail ? (
          <div className="space-y-3">
            <Skeleton className="h-8 w-1/2 mx-auto" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-center pb-3 border-b border-amber-200/70 dark:border-amber-800/40">
              <h3 className="text-xl font-extrabold text-[#065F46] dark:text-emerald-400">
                {detail.name_ar}
              </h3>
              {detail.number !== 1 && detail.number !== 9 && (
                <div className="text-base font-bold text-amber-800 dark:text-amber-300 mt-2">
                  بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                </div>
              )}
            </div>

            <div
              className="leading-[2.35] text-justify font-semibold text-slate-900 dark:text-slate-100"
              style={{ fontSize: `${fontSize}px` }}
            >
              {detail.ayahs.map((ayah) => {
                const isTarget =
                  Boolean(fromAyah && toAyah) &&
                  ayah.numberInSurah >= (fromAyah ?? 0) &&
                  ayah.numberInSurah <= (toAyah ?? 0);
                const isFirstTarget = ayah.numberInSurah === fromAyah;

                return (
                  <span
                    key={ayah.numberInSurah}
                    ref={isFirstTarget ? highlightRef : undefined}
                    className={
                      isTarget
                        ? 'bg-emerald-100/90 dark:bg-emerald-900/60 text-emerald-950 dark:text-emerald-100 rounded-md px-1 py-0.5 border-b-2 border-[#D97706]'
                        : ''
                    }
                  >
                    {ayah.text}{' '}
                    <span className="inline-flex items-center justify-center text-xs font-extrabold text-[#D97706] dark:text-amber-400 mx-1">
                      ﴿{ayah.numberInSurah}﴾
                    </span>{' '}
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
