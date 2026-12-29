import { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Minus, Plus, RotateCcw, Sparkles } from 'lucide-react';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import type { GradingRules, RecitationGrade, SurahMeta } from '../types';
import { QURAN_JUZ_LIST } from '../utils/quranJuz';
import { MushafReader } from './MushafReader';
import { SearchableAyahSelect } from './SearchableAyahSelect';
import { SearchableSurahSelect } from './SearchableSurahSelect';
import { Badge, Button, Select } from './ui';

const GRADES: RecitationGrade[] = ['امتياز', 'جيد جداً', 'جيد', 'مقبول', 'ضعيف (إعادة)'];

export type FlexibleRangeMode = 'ayahs' | 'full_surah' | 'surah_range' | 'juz' | 'juz_range';

export interface RecitationSlotValue {
  surah: number | null;
  from: number | null;
  to: number | null;
  grade: RecitationGrade | null;
  rangeMode?: FlexibleRangeMode;
  endSurah?: number | null;
  juzNumber?: number | null;
  endJuzNumber?: number | null;
  rangeLabel?: string | null;
}

export interface SlotErrorStats {
  hifz: number;
  tashkeel: number;
  tajweed: number;
  score_pct: number;
}

const DEFAULT_RULES: GradingRules = {
  hifz_weight: 1,
  tajweed_weight: 0.5,
  tashkeel_weight: 0.25,
  min_excellent: 90,
  min_very_good: 80,
  min_good: 70,
  min_acceptable: 55,
};

function getSuggestedGrade(percent: number, rules: GradingRules): RecitationGrade {
  if (percent >= rules.min_excellent) return 'امتياز';
  if (percent >= rules.min_very_good) return 'جيد جداً';
  if (percent >= rules.min_good) return 'جيد';
  if (percent >= rules.min_acceptable) return 'مقبول';
  return 'ضعيف (إعادة)';
}

function gradeDisplayLabel(g: RecitationGrade, isAr: boolean): string {
  if (!isAr) {
    if (g === 'امتياز') return 'Excellent';
    if (g === 'جيد جداً') return 'Very Good';
    if (g === 'جيد') return 'Good';
    if (g === 'مقبول') return 'Acceptable';
    return 'Weak (Retry)';
  }
  if (g === 'امتياز') return 'ممتاز';
  if (g === 'ضعيف (إعادة)') return 'ضعيف';
  return g;
}

export function SurahAyahSelector({
  title,
  surahs,
  value,
  onChange,
  required = false,
  accent = 'emerald',
  enableFlexibleModes = false,
  gradingRules,
  onSaveSlot,
  savingSlot = false,
  isSaved = false,
}: {
  title: string;
  surahs: SurahMeta[];
  value: RecitationSlotValue;
  onChange: (next: RecitationSlotValue) => void;
  required?: boolean;
  accent?: 'emerald' | 'gold';
  enableFlexibleModes?: boolean;
  gradingRules?: GradingRules;
  onSaveSlot?: (errors: SlotErrorStats) => void;
  savingSlot?: boolean;
  isSaved?: boolean;
}) {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [hifzErrors, setHifzErrors] = useState(0);
  const [tashkeelErrors, setTashkeelErrors] = useState(0);
  const [tajweedErrors, setTajweedErrors] = useState(0);
  const [showMushaf, setShowMushaf] = useState(false);

  const mode: FlexibleRangeMode = value.rangeMode ?? 'ayahs';
  const selectedSurah = surahs.find((s) => s.number === value.surah);
  const maxAyah = selectedSurah?.ayah_count ?? 1;

  const ayahNumbers = useMemo(() => {
    const arr: number[] = [];
    for (let i = 1; i <= maxAyah; i++) arr.push(i);
    return arr;
  }, [maxAyah]);

  const toAyahNumbers = useMemo(() => {
    const start = value.from ?? 1;
    const arr: number[] = [];
    for (let i = start; i <= maxAyah; i++) arr.push(i);
    return arr;
  }, [value.from, maxAyah]);

  // Calculate effective Ayah count across flexible modes (never 0, scales fairly for Juz/Surah range)
  const effectiveAyahCount = useMemo(() => {
    if (mode === 'surah_range' && value.surah && value.endSurah) {
      const low = Math.min(value.surah, value.endSurah);
      const high = Math.max(value.surah, value.endSurah);
      const sum = surahs
        .filter((s) => s.number >= low && s.number <= high)
        .reduce((acc, s) => acc + s.ayah_count, 0);
      return Math.max(1, sum);
    }
    if (mode === 'juz' && value.juzNumber) {
      const juz = QURAN_JUZ_LIST.find((j) => j.number === value.juzNumber);
      if (juz) {
        const sum = surahs
          .filter((s) => s.number >= juz.startSurah && s.number <= juz.endSurah)
          .reduce((acc, s) => acc + s.ayah_count, 0);
        return Math.max(30, sum);
      }
    }
    if (mode === 'juz_range' && value.juzNumber && value.endJuzNumber) {
      const lowJ = Math.min(value.juzNumber, value.endJuzNumber);
      const highJ = Math.max(value.juzNumber, value.endJuzNumber);
      const startJ = QURAN_JUZ_LIST.find((j) => j.number === lowJ);
      const endJ = QURAN_JUZ_LIST.find((j) => j.number === highJ);
      if (startJ && endJ) {
        const sum = surahs
          .filter((s) => s.number >= startJ.startSurah && s.number <= endJ.endSurah)
          .reduce((acc, s) => acc + s.ayah_count, 0);
        return Math.max(30, sum);
      }
    }
    return Math.max(1, (value.to ?? 1) - (value.from ?? 1) + 1);
  }, [mode, value.surah, value.endSurah, value.juzNumber, value.endJuzNumber, value.from, value.to, surahs]);

  const rules = gradingRules ?? DEFAULT_RULES;
  // Balanced & clamped formula using admin-configurable weights
  const effectiveCapacity = Math.max(15, effectiveAyahCount * 1.2);
  const weightedErrors =
    hifzErrors * rules.hifz_weight +
    tajweedErrors * rules.tajweed_weight +
    tashkeelErrors * rules.tashkeel_weight;
  const errorPct = Math.min(100, Math.round((weightedErrors / effectiveCapacity) * 1000) / 10);
  const scorePercent = Math.max(0, Math.round((100 - errorPct) * 10) / 10);
  const suggestedGrade = getSuggestedGrade(scorePercent, rules);
  const totalErrorsCount = hifzErrors + tashkeelErrors + tajweedErrors;

  const resetErrors = () => {
    setHifzErrors(0);
    setTashkeelErrors(0);
    setTajweedErrors(0);
  };

  const handleSurahChange = (num: number | null) => {
    resetErrors();
    if (!num) {
      onChange({ ...value, surah: null, from: null, to: null, grade: null, rangeLabel: null });
      return;
    }
    const meta = surahs.find((s) => s.number === num);
    const fullCount = meta?.ayah_count ?? 1;
    if (mode === 'full_surah') {
      onChange({
        ...value,
        surah: num,
        from: 1,
        to: fullCount,
        grade: value.grade ?? 'امتياز',
        rangeLabel: `${meta?.name_ar ?? ''} كاملة`,
      });
    } else if (mode === 'surah_range') {
      const endNum = value.endSurah ?? num;
      const endMeta = surahs.find((s) => s.number === endNum);
      onChange({
        ...value,
        surah: num,
        endSurah: endNum,
        from: 1,
        to: fullCount,
        grade: value.grade ?? 'امتياز',
        rangeLabel: `من ${meta?.name_ar ?? num} إلى ${endMeta?.name_ar ?? endNum}`,
      });
    } else {
      onChange({
        ...value,
        surah: num,
        from: 1,
        to: Math.min(10, fullCount),
        grade: value.grade ?? 'امتياز',
        rangeLabel: null,
      });
    }
  };

  const handleModeChange = (nextMode: FlexibleRangeMode) => {
    resetErrors();
    if (nextMode === 'juz_range') {
      const startJ = QURAN_JUZ_LIST[28]!; // Juz 29
      const endJ = QURAN_JUZ_LIST[29]!; // Juz 30
      const meta = surahs.find((s) => s.number === startJ.startSurah);
      onChange({
        ...value,
        rangeMode: 'juz_range',
        juzNumber: startJ.number,
        endJuzNumber: endJ.number,
        surah: startJ.startSurah,
        from: startJ.startAyah,
        to: meta?.ayah_count ?? startJ.startAyah,
        grade: value.grade ?? 'امتياز',
        rangeLabel: `من الجزء ${startJ.number} إلى الجزء ${endJ.number}`,
      });
      return;
    }
    if (nextMode === 'juz') {
      const juz = QURAN_JUZ_LIST[29]!; // Default Juz 30 (Amma)
      const meta = surahs.find((s) => s.number === juz.startSurah);
      onChange({
        ...value,
        rangeMode: 'juz',
        juzNumber: juz.number,
        surah: juz.startSurah,
        from: juz.startAyah,
        to: meta?.ayah_count ?? juz.startAyah,
        grade: value.grade ?? 'امتياز',
        rangeLabel: `${juz.name} كاملًا`,
      });
      return;
    }

    const currNum = value.surah ?? 78;
    const meta = surahs.find((s) => s.number === currNum);
    const fullCount = meta?.ayah_count ?? 1;
    if (nextMode === 'full_surah') {
      onChange({
        ...value,
        rangeMode: 'full_surah',
        surah: currNum,
        from: 1,
        to: fullCount,
        grade: value.grade ?? 'امتياز',
        rangeLabel: `${meta?.name_ar ?? ''} كاملة`,
      });
    } else if (nextMode === 'surah_range') {
      const endNum = Math.min(114, currNum + 1);
      const endMeta = surahs.find((s) => s.number === endNum);
      onChange({
        ...value,
        rangeMode: 'surah_range',
        surah: currNum,
        endSurah: endNum,
        from: 1,
        to: fullCount,
        grade: value.grade ?? 'امتياز',
        rangeLabel: `من ${meta?.name_ar ?? currNum} إلى ${endMeta?.name_ar ?? endNum}`,
      });
    } else {
      onChange({
        ...value,
        rangeMode: 'ayahs',
        surah: currNum,
        from: 1,
        to: Math.min(10, fullCount),
        grade: value.grade ?? 'امتياز',
        rangeLabel: null,
      });
    }
  };

  const renderErrorButtons = () => (
    <div className="flex flex-wrap items-center gap-2">
      {/* 1. خطأ في الحفظ */}
      <div className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-slate-900 border border-red-200 dark:border-red-800 px-3 py-2 text-xs shadow-xs">
        <button
          type="button"
          onClick={() => setHifzErrors((c) => c + 1)}
          className="inline-flex items-center gap-1.5 font-bold text-red-700 dark:text-red-300 hover:text-red-900 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {isAr ? 'خطأ في الحفظ' : 'Memorization'}
        </button>
        <span className="px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-200 font-extrabold">
          {hifzErrors}
        </span>
        {hifzErrors > 0 && (
          <button
            type="button"
            onClick={() => setHifzErrors((c) => Math.max(0, c - 1))}
            className="text-slate-400 hover:text-red-600 cursor-pointer"
            title={isAr ? 'تراجع' : 'Undo'}
          >
            <Minus className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* 2. خطأ في التشكيل */}
      <div className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs shadow-xs">
        <button
          type="button"
          onClick={() => setTashkeelErrors((c) => c + 1)}
          className="inline-flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-300 hover:text-amber-900 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {isAr ? 'خطأ في التشكيل' : 'Tashkeel'}
        </button>
        <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 font-extrabold">
          {tashkeelErrors}
        </span>
        {tashkeelErrors > 0 && (
          <button
            type="button"
            onClick={() => setTashkeelErrors((c) => Math.max(0, c - 1))}
            className="text-slate-400 hover:text-red-600 cursor-pointer"
            title={isAr ? 'تراجع' : 'Undo'}
          >
            <Minus className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* 3. خطأ في التجويد */}
      <div className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-slate-900 border border-orange-200 dark:border-orange-800 px-3 py-2 text-xs shadow-xs">
        <button
          type="button"
          onClick={() => setTajweedErrors((c) => c + 1)}
          className="inline-flex items-center gap-1.5 font-bold text-orange-700 dark:text-orange-300 hover:text-orange-900 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {isAr ? 'خطأ في التجويد' : 'Tajweed'}
        </button>
        <span className="px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/60 text-orange-800 dark:text-orange-200 font-extrabold">
          {tajweedErrors}
        </span>
        {tajweedErrors > 0 && (
          <button
            type="button"
            onClick={() => setTajweedErrors((c) => Math.max(0, c - 1))}
            className="text-slate-400 hover:text-red-600 cursor-pointer"
            title={isAr ? 'تراجع' : 'Undo'}
          >
            <Minus className="w-4 h-4" />
          </button>
        )}
      </div>

      {totalErrorsCount > 0 && (
        <button
          type="button"
          onClick={resetErrors}
          className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 px-2 py-1 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {isAr ? 'تصفير' : 'Reset'}
        </button>
      )}
    </div>
  );

  return (
    <div
      className={`rounded-2xl border p-4 space-y-3 ${
        accent === 'emerald'
          ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-800'
          : 'bg-amber-50/35 dark:bg-amber-950/20 border-amber-200/80 dark:border-amber-800'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h4 className="font-bold text-sm text-slate-800 dark:text-slate-100">{title}</h4>
          {isSaved && (
            <Badge variant="emerald">
              <CheckCircle2 className="w-3 h-3 me-1" />
              {isAr ? 'محفوظ اليوم' : 'Saved'}
            </Badge>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {value.surah && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setShowMushaf((v) => !v)}
            >
              <BookOpen className="w-3.5 h-3.5" />
              {showMushaf
                ? isAr
                  ? 'إغلاق المصحف'
                  : 'Close Mushaf'
                : isAr
                  ? 'فتح المصحف'
                  : 'Open Mushaf'}
            </Button>
          )}
          {onSaveSlot && (
            <Button
              type="button"
              size="sm"
              variant={accent === 'emerald' ? 'primary' : 'gold'}
              disabled={savingSlot || !value.surah || !value.grade}
              onClick={() =>
                onSaveSlot({
                  hifz: hifzErrors,
                  tashkeel: tashkeelErrors,
                  tajweed: tajweedErrors,
                  score_pct: scorePercent,
                })
              }
            >
              {savingSlot
                ? isAr
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : isAr
                  ? 'حفظ التقييم'
                  : 'Save Grade'}
            </Button>
          )}
        </div>
      </div>

      {enableFlexibleModes && (
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['ayahs', isAr ? 'آيات محددة' : 'Specific Ayahs'],
              ['full_surah', isAr ? 'سورة كاملة' : 'Full Surah'],
              ['surah_range', isAr ? 'من سورة إلى سورة' : 'Surah Range'],
              ['juz', isAr ? 'جزء كامل' : 'Full Juz'],
              ['juz_range', isAr ? 'من جزء إلى جزء' : 'Juz Range'],
            ] as Array<[FlexibleRangeMode, string]>
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => handleModeChange(m)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                mode === m
                  ? 'bg-[#065F46] text-white border-[#065F46]'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {mode === 'juz_range' ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Select
            label={isAr ? 'من جزء' : 'From Juz'}
            value={value.juzNumber ?? 29}
            onChange={(e) => {
              const jNum = Number(e.target.value);
              const endNum = value.endJuzNumber ?? 30;
              const juz = QURAN_JUZ_LIST.find((j) => j.number === jNum);
              if (juz) {
                const meta = surahs.find((s) => s.number === juz.startSurah);
                onChange({
                  ...value,
                  rangeMode: 'juz_range',
                  juzNumber: jNum,
                  endJuzNumber: endNum,
                  surah: juz.startSurah,
                  from: juz.startAyah,
                  to: meta?.ayah_count ?? juz.startAyah,
                  grade: value.grade ?? 'امتياز',
                  rangeLabel: `من الجزء ${jNum} إلى الجزء ${endNum}`,
                });
              }
            }}
          >
            {QURAN_JUZ_LIST.map((j) => (
              <option key={j.number} value={j.number}>
                {j.name}
              </option>
            ))}
          </Select>

          <Select
            label={isAr ? 'إلى جزء' : 'To Juz'}
            value={value.endJuzNumber ?? 30}
            onChange={(e) => {
              const endNum = Number(e.target.value);
              const startNum = value.juzNumber ?? 29;
              onChange({
                ...value,
                endJuzNumber: endNum,
                rangeLabel: `من الجزء ${startNum} إلى الجزء ${endNum}`,
              });
            }}
          >
            {QURAN_JUZ_LIST.map((j) => (
              <option key={j.number} value={j.number}>
                {j.name}
              </option>
            ))}
          </Select>

          <Select
            label={isAr ? 'التقدير النهائي' : 'Final Grade'}
            value={value.grade ?? ''}
            onChange={(e) =>
              onChange({
                ...value,
                grade: (e.target.value || null) as RecitationGrade | null,
              })
            }
          >
            {!required && <option value="">—</option>}
            {GRADES.map((g) => (
              <option key={g} value={g}>
                {gradeDisplayLabel(g, isAr)}
              </option>
            ))}
          </Select>
        </div>
      ) : mode === 'juz' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label={isAr ? 'اختر الجزء' : 'Select Juz'}
            value={value.juzNumber ?? 30}
            onChange={(e) => {
              const jNum = Number(e.target.value);
              const juz = QURAN_JUZ_LIST.find((j) => j.number === jNum);
              if (juz) {
                const meta = surahs.find((s) => s.number === juz.startSurah);
                onChange({
                  ...value,
                  rangeMode: 'juz',
                  juzNumber: juz.number,
                  surah: juz.startSurah,
                  from: juz.startAyah,
                  to: meta?.ayah_count ?? juz.startAyah,
                  grade: value.grade ?? 'امتياز',
                  rangeLabel: `${juz.name} كاملًا`,
                });
              }
            }}
          >
            {QURAN_JUZ_LIST.map((j) => (
              <option key={j.number} value={j.number}>
                {j.name}
              </option>
            ))}
          </Select>

          <Select
            label={isAr ? 'التقدير النهائي' : 'Final Grade'}
            value={value.grade ?? ''}
            onChange={(e) =>
              onChange({
                ...value,
                grade: (e.target.value || null) as RecitationGrade | null,
              })
            }
          >
            {!required && <option value="">—</option>}
            {GRADES.map((g) => (
              <option key={g} value={g}>
                {gradeDisplayLabel(g, isAr)}
              </option>
            ))}
          </Select>
        </div>
      ) : mode === 'surah_range' ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <SearchableSurahSelect
            label={isAr ? 'من سورة' : 'From Surah'}
            surahs={surahs}
            value={value.surah}
            onChange={handleSurahChange}
            allowEmpty={!required}
          />
          <SearchableSurahSelect
            label={isAr ? 'إلى سورة' : 'To Surah'}
            surahs={surahs}
            value={value.endSurah ?? value.surah}
            onChange={(endNum) => {
              if (!endNum) return;
              const startMeta = surahs.find((s) => s.number === value.surah);
              const endMeta = surahs.find((s) => s.number === endNum);
              onChange({
                ...value,
                endSurah: endNum,
                rangeLabel: `من ${startMeta?.name_ar ?? value.surah} إلى ${endMeta?.name_ar ?? endNum}`,
              });
            }}
          />
          <Select
            label={isAr ? 'التقدير النهائي' : 'Final Grade'}
            disabled={!value.surah}
            value={value.grade ?? ''}
            onChange={(e) =>
              onChange({
                ...value,
                grade: (e.target.value || null) as RecitationGrade | null,
              })
            }
          >
            {!required && <option value="">—</option>}
            {GRADES.map((g) => (
              <option key={g} value={g}>
                {gradeDisplayLabel(g, isAr)}
              </option>
            ))}
          </Select>
        </div>
      ) : (
        <div className={`grid grid-cols-1 ${mode === 'full_surah' ? 'sm:grid-cols-2' : 'sm:grid-cols-4'} gap-3`}>
          <SearchableSurahSelect
            label={isAr ? 'السورة (بحث)' : 'Surah (Search)'}
            surahs={surahs}
            value={value.surah}
            onChange={handleSurahChange}
            allowEmpty={!required}
            emptyLabel={isAr ? '— بدون —' : '— None —'}
          />

          {mode === 'ayahs' && (
            <>
              <SearchableAyahSelect
                label={isAr ? 'من آية' : 'From Ayah'}
                disabled={!value.surah}
                numbers={ayahNumbers}
                value={value.from}
                prefix={isAr ? 'آية' : 'Ayah'}
                onChange={(fromVal) =>
                  onChange({
                    ...value,
                    from: fromVal,
                    to: value.to && value.to < fromVal ? fromVal : value.to,
                  })
                }
              />

              <SearchableAyahSelect
                label={isAr ? 'إلى آية' : 'To Ayah'}
                disabled={!value.surah}
                numbers={toAyahNumbers}
                value={value.to}
                prefix={isAr ? 'آية' : 'Ayah'}
                onChange={(toVal) => onChange({ ...value, to: toVal })}
              />
            </>
          )}

          <Select
            label={isAr ? 'التقدير النهائي' : 'Final Grade'}
            disabled={!value.surah}
            value={value.grade ?? ''}
            onChange={(e) =>
              onChange({
                ...value,
                grade: (e.target.value || null) as RecitationGrade | null,
              })
            }
          >
            {!required && <option value="">—</option>}
            {GRADES.map((g) => (
              <option key={g} value={g}>
                {gradeDisplayLabel(g, isAr)}
              </option>
            ))}
          </Select>
        </div>
      )}

      {showMushaf && value.surah && (
        <div className="space-y-3 pt-1">
          <MushafReader
            compact
            surahNumber={value.surah}
            fromAyah={value.from}
            toAyah={value.to}
            surahs={surahs}
            onSurahChange={(nextS) => handleSurahChange(nextS)}
            fullscreenFooter={
              <div className="space-y-1.5" dir="rtl">
                {renderErrorButtons()}
                <div className="flex items-center justify-between text-[11px] font-bold text-[#065F46] dark:text-emerald-400">
                  <span>
                    {isAr
                      ? `التقييم المقترح: ${gradeDisplayLabel(suggestedGrade, isAr)} (${scorePercent}%)`
                      : `Suggested: ${gradeDisplayLabel(suggestedGrade, isAr)} (${scorePercent}%)`}
                  </span>
                  {onSaveSlot && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={savingSlot || !value.surah}
                      onClick={() =>
                        onSaveSlot({
                          hifz: hifzErrors,
                          tashkeel: tashkeelErrors,
                          tajweed: tajweedErrors,
                          score_pct: scorePercent,
                        })
                      }
                    >
                      {savingSlot ? (isAr ? 'جاري الحفظ...' : 'Saving...') : (isAr ? 'حفظ التقييم' : 'Save')}
                    </Button>
                  )}
                </div>
              </div>
            }
          />
        </div>
      )}

      {value.surah && (
        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60 space-y-2.5">
          {renderErrorButtons()}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-700 px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D97706]" />
              <span className="font-bold text-slate-700 dark:text-slate-200">
                {isAr ? 'التقييم المقترح:' : 'Suggested:'}
              </span>
              <span className="font-extrabold text-[#065F46] dark:text-emerald-400">
                {scorePercent}%
              </span>
              <Badge variant={suggestedGrade === 'ضعيف (إعادة)' ? 'red' : 'gold'}>
                {gradeDisplayLabel(suggestedGrade, isAr)}
              </Badge>
              <span className="text-[11px] text-slate-500">
                {isAr
                  ? `(نسبة الأخطاء: ${errorPct}% • ${effectiveAyahCount} آية)`
                  : `(Error rate: ${errorPct}% • ${effectiveAyahCount} ayahs)`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onChange({ ...value, grade: suggestedGrade })}
              className="text-xs font-bold text-[#065F46] dark:text-emerald-400 hover:underline cursor-pointer"
            >
              {isAr ? 'اعتماد المقترح' : 'Apply Suggestion'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
