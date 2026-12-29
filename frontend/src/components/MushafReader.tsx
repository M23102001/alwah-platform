import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Maximize2, Minimize2, Minus, Palette, Plus } from 'lucide-react';
import { quranApi, type MushafPageData } from '../services/quran.api';
import type { SurahMeta } from '../types';
import { QURAN_JUZ_LIST } from '../utils/quranJuz';
import { getPageForAyah, MUSHAF_TOTAL_PAGES } from '../utils/mushafPages';
import { SearchableSurahSelect } from './SearchableSurahSelect';
import { Button, Select, Skeleton } from './ui';

const QALQALAH_CHARS = new Set(['ق', 'ط', 'ب', 'ج', 'د']);
const TAFKHEEM_CHARS = new Set(['خ', 'ص', 'ض', 'غ', 'ظ']);
const DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED]/;
const BASMALAH_PREFIX_RE = /^بِسْمِ\s+[ٱا]للَّهِ\s+[ٱا]لرَّحْمَٰنِ\s+[ٱا]لرَّحِيمِ\s*/;

function stripLeadingBasmalah(text: string, surahNumber: number, numberInSurah: number): string {
  if (numberInSurah !== 1 || surahNumber === 1 || surahNumber === 9) return text;
  const cleaned = text.replace(BASMALAH_PREFIX_RE, '').trim();
  return cleaned.length > 0 ? cleaned : text;
}

/** Color-codes Arabic Quranic words with Tajweed rule colors matching standard Tajweed Mushaf */
function renderTajweedText(text: string): ReactNode {
  const words = text.split(' ');
  return words.map((word, wIdx) => {
    const chars = Array.from(word);
    const nodes: ReactNode[] = [];
    let i = 0;
    while (i < chars.length) {
      let cluster = chars[i]!;
      let j = i + 1;
      while (j < chars.length && DIACRITICS_RE.test(chars[j]!)) {
        cluster += chars[j]!;
        j++;
      }

      const base = chars[i]!;
      const hasSukun = cluster.includes('\u0652');
      const hasShaddah = cluster.includes('\u0651');
      const hasMaddah = cluster.includes('\u0653') || cluster.includes('\u0670');
      const nextBase = chars[j] ?? '';

      let colorClass = '';
      if (base === 'ٱ') {
        colorClass = 'text-slate-400 dark:text-slate-500';
      } else if (
        hasMaddah ||
        ((base === 'ا' || base === 'و' || base === 'ي' || base === 'ى') &&
          (nextBase === 'ء' || nextBase === 'أ' || nextBase === 'إ' || nextBase === 'ئ' || nextBase === 'ؤ'))
      ) {
        colorClass = 'text-rose-600 dark:text-rose-400';
      } else if ((base === 'ن' || base === 'م') && (hasShaddah || hasSukun)) {
        colorClass = 'text-emerald-600 dark:text-emerald-400';
      } else if (QALQALAH_CHARS.has(base) && hasSukun) {
        colorClass = 'text-sky-600 dark:text-sky-400';
      } else if (TAFKHEEM_CHARS.has(base)) {
        colorClass = 'text-blue-700 dark:text-sky-300';
      }

      nodes.push(
        colorClass ? (
          <span key={i} className={colorClass}>
            {cluster}
          </span>
        ) : (
          cluster
        )
      );
      i = j;
    }

    return (
      <span key={wIdx}>
        {nodes}
        {wIdx < words.length - 1 ? ' ' : ''}
      </span>
    );
  });
}

export function MushafReader({
  surahNumber,
  fromAyah,
  toAyah,
  surahs,
  onSurahChange,
  compact = false,
  fullscreenFooter,
  controlledPage,
  onPageChange,
}: {
  surahNumber: number;
  fromAyah?: number | null;
  toAyah?: number | null;
  surahs?: SurahMeta[];
  onSurahChange?: (nextSurah: number) => void;
  compact?: boolean;
  fullscreenFooter?: ReactNode;
  controlledPage?: number;
  onPageChange?: (nextPage: number) => void;
}) {
  const [surahList, setSurahList] = useState<SurahMeta[]>(surahs ?? []);
  const [currentPage, setCurrentPage] = useState<number>(() => getPageForAyah(surahNumber, fromAyah ?? 1));
  const [pageInput, setPageInput] = useState<string>(() => String(getPageForAyah(surahNumber, fromAyah ?? 1)));
  const [pageData, setPageData] = useState<MushafPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [fontSize, setFontSize] = useState<number>(compact ? 21 : 25);
  const [tajweedMode, setTajweedMode] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const highlightRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const targetPage = getPageForAyah(surahNumber, fromAyah ?? 1);
    setCurrentPage(targetPage);
    setPageInput(String(targetPage));
  }, [surahNumber, fromAyah]);

  useEffect(() => {
    if (typeof controlledPage === 'number' && controlledPage >= 1 && controlledPage <= MUSHAF_TOTAL_PAGES) {
      setCurrentPage(controlledPage);
      setPageInput(String(controlledPage));
    }
  }, [controlledPage]);

  useEffect(() => {
    if (surahs && surahs.length > 0) {
      setSurahList(surahs);
      return;
    }
    quranApi.listSurahs().then((r) => setSurahList(r.surahs)).catch(() => {});
  }, [surahs]);

  useEffect(() => {
    setLoading(true);
    setPageInput(String(currentPage));
    quranApi
      .getPage(currentPage)
      .then((res) => setPageData(res.mushafPage))
      .finally(() => setLoading(false));
  }, [currentPage]);

  useEffect(() => {
    if (!loading && highlightRef.current) {
      highlightRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [loading, currentPage, fromAyah]);

  const goToPage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(MUSHAF_TOTAL_PAGES, Math.floor(nextPage)));
    setCurrentPage(clamped);
    setPageInput(String(clamped));
    onPageChange?.(clamped);
  };

  const handleSelectSurah = (num: number | null) => {
    if (!num) return;
    goToPage(getPageForAyah(num, 1));
    onSurahChange?.(num);
  };

  const primarySection = pageData?.sections[0];
  const displaySurahNumber = primarySection?.surahNumber ?? surahNumber;
  const displayFirstAyah = primarySection?.ayahs[0]?.numberInSurah ?? 1;

  const currentJuz = useMemo(() => {
    const found = QURAN_JUZ_LIST.find((j) => {
      const afterStart =
        displaySurahNumber > j.startSurah ||
        (displaySurahNumber === j.startSurah && displayFirstAyah >= j.startAyah);
      const beforeEnd =
        displaySurahNumber < j.endSurah ||
        (displaySurahNumber === j.endSurah && displayFirstAyah <= j.endAyah);
      return afterStart && beforeEnd;
    });
    return found ?? QURAN_JUZ_LIST[0]!;
  }, [displaySurahNumber, displayFirstAyah]);

  const headerSurahLabel = useMemo(() => {
    if (!pageData || pageData.sections.length === 0) return '';
    if (pageData.sections.length === 1) {
      const s = pageData.sections[0]!;
      return `${s.name_ar} (${s.surahNumber})`;
    }
    return pageData.sections.map((s) => s.name_ar).join(' • ');
  }, [pageData]);

  return (
    <div
      className={
        fullscreen
          ? 'fixed inset-0 z-50 bg-[#FDFBF2] dark:bg-[#1E2022] flex flex-col overflow-hidden'
          : 'rounded-2xl border-2 border-[#C59B38] dark:border-emerald-700/60 bg-[#FDFBF2] dark:bg-[#1E2022] overflow-hidden shadow-md w-full max-w-full'
      }
    >
      {/* Controls Toolbar */}
      <div className="p-2.5 sm:p-3.5 bg-emerald-900/5 dark:bg-black/25 border-b border-[#C59B38]/40 dark:border-slate-700 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-[160px] flex-1">
            <BookOpen className="w-4 h-4 text-[#065F46] dark:text-emerald-400 shrink-0" />
            <div className="flex-1 min-w-[130px]">
              <SearchableSurahSelect
                surahs={surahList}
                value={displaySurahNumber}
                onChange={handleSelectSurah}
              />
            </div>
          </div>

          <div className="w-full sm:w-44">
            <Select
              value={currentJuz.number}
              onChange={(e) => {
                const j = QURAN_JUZ_LIST.find((x) => x.number === Number(e.target.value));
                if (j) goToPage(getPageForAyah(j.startSurah, j.startAyah));
              }}
            >
              {QURAN_JUZ_LIST.map((j) => (
                <option key={j.number} value={j.number}>
                  {j.name}
                </option>
              ))}
            </Select>
          </div>

          <form
            className="flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = Number(pageInput);
              if (Number.isFinite(parsed) && parsed >= 1) {
                goToPage(parsed);
              }
            }}
          >
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">صفحة</span>
            <input
              type="number"
              min={1}
              max={MUSHAF_TOTAL_PAGES}
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={() => {
                const parsed = Number(pageInput);
                if (Number.isFinite(parsed) && parsed >= 1 && parsed <= MUSHAF_TOTAL_PAGES) {
                  if (parsed !== currentPage) goToPage(parsed);
                } else {
                  setPageInput(String(currentPage));
                }
              }}
              className="w-16 rounded-lg border border-[#C59B38]/60 bg-white dark:bg-slate-800 px-2 py-1 text-center text-xs font-bold text-slate-900 dark:text-white focus:border-[#065F46] focus:outline-none"
            />
          </form>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
          <div className="flex items-center gap-1">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={currentPage <= 1}
              onClick={() => goToPage(currentPage - 1)}
              title="الصفحة السابقة"
            >
              <ChevronRight className="w-4 h-4" />
              <span className="hidden sm:inline text-[11px]">الصفحة السابقة</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={currentPage >= MUSHAF_TOTAL_PAGES}
              onClick={() => goToPage(currentPage + 1)}
              title="الصفحة التالية"
            >
              <span className="hidden sm:inline text-[11px]">الصفحة التالية</span>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant={tajweedMode ? 'primary' : 'secondary'}
              onClick={() => setTajweedMode((t) => !t)}
              title="مصحف التجويد الملون"
            >
              <Palette className="w-3.5 h-3.5" />
              <span className="text-[11px]">{tajweedMode ? 'تجويد ملون' : 'عادي'}</span>
            </Button>
          </div>

          <div className="flex items-center gap-1">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setFontSize((s) => Math.max(16, s - 2))}
            >
              <Minus className="w-3.5 h-3.5" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setFontSize((s) => Math.min(36, s + 2))}
            >
              <Plus className="w-3.5 h-3.5" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setFullscreen((f) => !f)}
              title={fullscreen ? 'تصغير' : 'ملء الشاشة'}
            >
              {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </Button>
          </div>
        </div>
      </div>

      {/* Ornate Full Madinah Mushaf Page (no vertical cut-off) */}
      <div
        className={`px-2 py-2.5 sm:p-5 overflow-x-hidden ${fullscreen ? 'flex-1 overflow-y-auto' : ''}`}
        dir="rtl"
      >
        {loading || !pageData ? (
          <div className="space-y-3 p-4">
            <Skeleton className="h-10 w-1/2 mx-auto" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : (
          <div className="rounded-xl border-[3px] border-double border-[#C59B38] dark:border-emerald-700/70 bg-[#FFFEF8] dark:bg-[#232628] shadow-inner overflow-hidden flex flex-col">
            {/* Top Page Header */}
            <div className="px-3 py-1.5 bg-gradient-to-l from-[#065F46]/10 via-amber-500/10 to-[#065F46]/10 dark:from-black/30 dark:to-black/30 border-b border-[#C59B38]/60 flex items-center justify-between text-xs font-bold text-[#065F46] dark:text-slate-300">
              <span>{currentJuz.name}</span>
              <span>{headerSurahLabel}</span>
            </div>

            <div className="px-3 py-3 sm:px-6 sm:py-5 space-y-5">
              {pageData.sections.map((section) => {
                const startsAtBeginning = section.ayahs[0]?.numberInSurah === 1;
                return (
                  <div key={section.surahNumber} className="space-y-3">
                    {startsAtBeginning && (
                      <div className="text-center space-y-1.5 py-2 rounded-xl bg-gradient-to-r from-emerald-50 via-amber-50/70 to-emerald-50 dark:from-emerald-950/50 dark:via-amber-950/20 dark:to-emerald-950/50 border border-[#C59B38]/50">
                        <h3
                          className="text-xl sm:text-2xl font-bold text-[#065F46] dark:text-amber-300"
                          style={{ fontFamily: "'Amiri', 'Cairo', serif" }}
                        >
                          {section.name_ar}
                        </h3>
                        {section.surahNumber !== 1 && section.surahNumber !== 9 && (
                          <div
                            className="text-lg sm:text-xl text-amber-900 dark:text-amber-200"
                            style={{ fontFamily: "'Amiri Quran', 'Amiri', serif" }}
                          >
                            بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                          </div>
                        )}
                      </div>
                    )}

                    {/* Quran Verses */}
                    <div
                      className="leading-[2.4] sm:leading-[2.7] text-right sm:text-justify text-slate-900 dark:text-slate-100 break-words"
                      style={{
                        fontSize: `clamp(17px, 4.5vw, ${fontSize}px)`,
                        fontFamily: "'Amiri Quran', 'Amiri', 'Cairo', serif",
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {section.ayahs.map((ayah) => {
                        const displayText = stripLeadingBasmalah(
                          ayah.text,
                          section.surahNumber,
                          ayah.numberInSurah
                        );
                        const isTarget =
                          section.surahNumber === surahNumber &&
                          Boolean(fromAyah && toAyah) &&
                          ayah.numberInSurah >= (fromAyah ?? 0) &&
                          ayah.numberInSurah <= (toAyah ?? 0);
                        const isFirstTarget =
                          section.surahNumber === surahNumber && ayah.numberInSurah === fromAyah;

                        return (
                          <span
                            key={`${section.surahNumber}-${ayah.numberInSurah}`}
                            ref={isFirstTarget ? highlightRef : undefined}
                            className={
                              isTarget
                                ? 'bg-emerald-100/80 dark:bg-emerald-900/50 rounded-md px-1 py-0.5 border-b-2 border-[#D97706]'
                                : ''
                            }
                          >
                            {tajweedMode ? renderTajweedText(displayText) : displayText}{' '}
                            <span className="inline-flex items-center justify-center text-[0.78em] font-bold text-[#9A6B16] dark:text-amber-300 mx-0.5 px-1 rounded-full bg-amber-100/60 dark:bg-amber-950/50 border border-[#C59B38]/50">
                              ﴿{ayah.numberInSurah}﴾
                            </span>{' '}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tajweed Legend */}
            {tajweedMode && (
              <div className="px-3 py-1.5 bg-amber-50/70 dark:bg-black/30 border-t border-[#C59B38]/40 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] font-bold text-slate-700 dark:text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600 inline-block" /> مد واجب / لازم
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" /> غنة وإخفاء
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-600 inline-block" /> قلقلة
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-700 inline-block" /> تفخيم
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400 inline-block" /> لا يُلفظ
                </span>
              </div>
            )}

            {/* Page Footer with Centered Mushaf Page Number */}
            <div className="px-3 py-2 bg-[#065F46]/5 dark:bg-black/40 border-t border-[#C59B38]/50 flex items-center justify-between gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={currentPage <= 1}
                onClick={() => goToPage(currentPage - 1)}
              >
                <ChevronRight className="w-4 h-4" />
                السابقة
              </Button>
              <span className="px-3 py-0.5 rounded-full bg-[#065F46] text-amber-200 text-xs font-extrabold border border-[#C59B38]">
                صفحة {currentPage} / {MUSHAF_TOTAL_PAGES}
              </span>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={currentPage >= MUSHAF_TOTAL_PAGES}
                onClick={() => goToPage(currentPage + 1)}
              >
                التالية
                <ChevronLeft className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {fullscreen && fullscreenFooter && (
        <div className="p-2.5 sm:p-3 bg-white/95 dark:bg-slate-900/95 border-t border-[#C59B38]/60 shadow-lg">
          {fullscreenFooter}
        </div>
      )}
    </div>
  );
}
