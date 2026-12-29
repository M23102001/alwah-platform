import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Award, BookMarked, CheckCircle2, Search, Sparkles, UserCheck, UserX } from 'lucide-react';
import { SearchableAyahSelect } from '../../components/SearchableAyahSelect';
import { SearchableSurahSelect } from '../../components/SearchableSurahSelect';
import { computeNextRange, QURAN_JUZ_LIST } from '../../utils/quranJuz';
import {
  SurahAyahSelector,
  type RecitationSlotValue,
  type SlotErrorStats,
} from '../../components/SurahAyahSelector';
import { SurahExamModal } from '../../components/SurahExamModal';
import { Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import { useToast } from '../../hooks/useToast';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { quranApi } from '../../services/quran.api';
import { teacherApi } from '../../services/teacher.api';
import type { DailyAttendanceResponse, DailyRecitation, GradingRules, SurahMeta, TeacherStudent } from '../../types';

const EMPTY_SLOT: RecitationSlotValue = { surah: null, from: null, to: null, grade: null };

interface NextSlotRange {
  surah: number | null;
  from: number | null;
  to: number | null;
  endSurah?: number | null;
  rangeLabel?: string | null;
}

const EMPTY_NEXT_SLOT: NextSlotRange = { surah: null, from: null, to: null, endSurah: null, rangeLabel: null };

function NextSlotRow({
  title,
  surahs,
  value,
  onChange,
  isAr,
  allowEmpty = true,
  enableFlexibleModes = false,
}: {
  title: string;
  surahs: SurahMeta[];
  value: NextSlotRange;
  onChange: (next: NextSlotRange) => void;
  isAr: boolean;
  allowEmpty?: boolean;
  enableFlexibleModes?: boolean;
}) {
  const meta = surahs.find((s) => s.number === value.surah);
  const maxAyah = meta?.ayah_count ?? 1;
  const fromVal = value.from ?? 1;
  const ayahNums = Array.from({ length: maxAyah }, (_, i) => i + 1);
  const toAyahNums = ayahNums.filter((n) => n >= fromVal);
  const [rangeMode, setRangeMode] = useState<'ayahs' | 'full_surah' | 'juz' | 'surah_range'>('ayahs');
  const [endSurah, setEndSurah] = useState<number | null>(value.surah);

  return (
    <div className="rounded-xl bg-white/75 dark:bg-slate-900/60 border border-sky-200/80 dark:border-sky-800/80 p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold text-sky-900 dark:text-sky-200">{title}</div>
        {enableFlexibleModes && (
          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: 'ayahs', label: 'نطاق آيات' },
                { id: 'full_surah', label: 'سورة كاملة' },
                { id: 'surah_range', label: 'من سورة إلى سورة' },
                { id: 'juz', label: 'جزء كامل' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRangeMode(opt.id)}
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ${
                  rangeMode === opt.id ? 'bg-[#065F46] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {rangeMode === 'juz' ? (
        <Select
          onChange={(e) => {
            const j = QURAN_JUZ_LIST.find((x) => x.number === Number(e.target.value));
            if (j) {
              const m = surahs.find((s) => s.number === j.startSurah);
              onChange({
                surah: j.startSurah,
                from: j.startAyah,
                to: m?.ayah_count ?? j.startAyah,
                rangeLabel: `${j.name} كاملًا`,
              });
            }
          }}
        >
          <option value="">— اختر الجزء —</option>
          {QURAN_JUZ_LIST.map((j) => (
            <option key={j.number} value={j.number}>
              {j.name}
            </option>
          ))}
        </Select>
      ) : rangeMode === 'surah_range' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <SearchableSurahSelect
            surahs={surahs}
            value={value.surah}
            allowEmpty={allowEmpty}
            emptyLabel={isAr ? '— من سورة —' : '— From Surah —'}
            onChange={(num) => {
              if (!num) {
                onChange(EMPTY_NEXT_SLOT);
                return;
              }
              const m = surahs.find((s) => s.number === num);
              const targetEnd = endSurah ?? num;
              const endMeta = surahs.find((s) => s.number === targetEnd);
              onChange({
                surah: num,
                endSurah: targetEnd,
                from: 1,
                to: m?.ayah_count ?? 1,
                rangeLabel: `من ${m?.name_ar ?? num} إلى ${endMeta?.name_ar ?? targetEnd}`,
              });
            }}
          />
          <SearchableSurahSelect
            surahs={surahs}
            value={endSurah}
            allowEmpty
            emptyLabel={isAr ? '— إلى سورة —' : '— To Surah —'}
            onChange={(num) => {
              setEndSurah(num);
              if (num && value.surah) {
                const m = surahs.find((s) => s.number === value.surah);
                const endMeta = surahs.find((s) => s.number === num);
                onChange({
                  surah: value.surah,
                  endSurah: num,
                  from: 1,
                  to: m?.ayah_count ?? 1,
                  rangeLabel: `من ${m?.name_ar ?? value.surah} إلى ${endMeta?.name_ar ?? num}`,
                });
              }
            }}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <SearchableSurahSelect
            surahs={surahs}
            value={value.surah}
            allowEmpty={allowEmpty}
            emptyLabel={isAr ? '— بدون —' : '— None —'}
            onChange={(num) => {
              if (!num) {
                onChange(EMPTY_NEXT_SLOT);
                return;
              }
              const m = surahs.find((s) => s.number === num);
              onChange({
                surah: num,
                from: 1,
                to: rangeMode === 'full_surah' ? (m?.ayah_count ?? 1) : Math.min(10, m?.ayah_count ?? 10),
                rangeLabel: rangeMode === 'full_surah' ? `${m?.name_ar ?? num} كاملة` : null,
              });
            }}
          />
          {rangeMode === 'ayahs' && (
            <>
              <SearchableAyahSelect
                disabled={!value.surah}
                numbers={ayahNums}
                value={value.from}
                prefix={isAr ? 'من آية' : 'From'}
                onChange={(f) =>
                  onChange({
                    surah: value.surah,
                    from: f,
                    to: value.to && value.to < f ? f : value.to,
                  })
                }
              />
              <SearchableAyahSelect
                disabled={!value.surah}
                numbers={toAyahNums}
                value={value.to}
                prefix={isAr ? 'إلى آية' : 'To'}
                onChange={(t) =>
                  onChange({
                    surah: value.surah,
                    from: fromVal,
                    to: t,
                  })
                }
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function TeacherRecitationPage() {
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [students, setStudents] = useState<TeacherStudent[]>([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [savingSlot, setSavingSlot] = useState<string | null>(null);
  const [postSaveSlot, setPostSaveSlot] = useState<'lawh' | 'madi1' | 'madi2' | 'madi3' | null>(null);

  const [studentId, setStudentId] = useState<number>(0);
  const [date, setDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [attendance, setAttendance] = useState<DailyAttendanceResponse | null>(null);
  const [showAbsentList, setShowAbsentList] = useState(false);

  const [todayRecord, setTodayRecord] = useState<DailyRecitation | null>(null);
  const [dueSummary, setDueSummary] = useState<string | null>(null);
  const [gradingRules, setGradingRules] = useState<GradingRules | undefined>(undefined);

  const [lawh, setLawh] = useState<RecitationSlotValue>({
    surah: 114,
    from: 1,
    to: 6,
    grade: 'امتياز',
  });
  const [madi1, setMadi1] = useState<RecitationSlotValue>(EMPTY_SLOT);
  const [madi2, setMadi2] = useState<RecitationSlotValue>(EMPTY_SLOT);
  const [madi3, setMadi3] = useState<RecitationSlotValue>(EMPTY_SLOT);

  // Structured next assignment ("الواجب الجديد: لوح + 3 ماضي")
  const [nextSurah, setNextSurah] = useState<number | null>(null);
  const [nextFrom, setNextFrom] = useState<number | null>(null);
  const [nextTo, setNextTo] = useState<number | null>(null);
  const [nextLawhRangeLabel, setNextLawhRangeLabel] = useState<string | null>(null);
  const [nextMadi1, setNextMadi1] = useState<NextSlotRange>(EMPTY_NEXT_SLOT);
  const [nextMadi2, setNextMadi2] = useState<NextSlotRange>(EMPTY_NEXT_SLOT);
  const [nextMadi3, setNextMadi3] = useState<NextSlotRange>(EMPTY_NEXT_SLOT);
  const [nextNote, setNextNote] = useState('');
  const [nextManuallyEdited, setNextManuallyEdited] = useState(false);

  const [notes, setNotes] = useState('');

  const [examPrompt, setExamPrompt] = useState<{
    studentId: number;
    studentName: string;
    surahNumber: number;
    surahName: string;
  } | null>(null);
  const [showExamModal, setShowExamModal] = useState(false);

  useEffect(() => {
    Promise.all([
      teacherApi.listStudents(),
      quranApi.listSurahs(),
      teacherApi.getGradingSettings().catch(() => null),
    ])
      .then(([stRes, qRes, rulesRes]) => {
        setStudents(stRes.students);
        setSurahs(qRes.surahs);
        if (rulesRes?.rules) setGradingRules(rulesRes.rules);

        const paramId = Number(searchParams.get('studentId'));
        const initialStudent =
          stRes.students.find((s) => s.id === paramId) ?? stRes.students[0];
        if (initialStudent) {
          setStudentId(initialStudent.id);
        }
      })
      .finally(() => setLoading(false));
  }, [searchParams]);

  useEffect(() => {
    teacherApi
      .getDailyAttendance(date)
      .then(setAttendance)
      .catch(() => setAttendance(null));
  }, [date]);

  const computeSuggestedNext = useCallback(
    (currSurah: number | null, currFrom: number | null, currTo: number | null) => {
      if (!currSurah || !currTo || surahs.length === 0) return;
      const meta = surahs.find((s) => s.number === currSurah);
      if (!meta) return;

      const chunk = Math.max(1, (currTo - (currFrom ?? 1)) + 1);
      if (currTo < meta.ayah_count) {
        setNextSurah(currSurah);
        setNextFrom(currTo + 1);
        setNextTo(Math.min(meta.ayah_count, currTo + chunk));
      } else {
        // Finished current surah -> suggest previous number (since memorization starts at 114 Al-Nas -> 1)
        const prevSurahNum = currSurah > 1 ? currSurah - 1 : 1;
        const prevMeta = surahs.find((s) => s.number === prevSurahNum);
        setNextSurah(prevSurahNum);
        setNextFrom(1);
        setNextTo(Math.min(chunk, prevMeta?.ayah_count ?? 10));
      }
    },
    [surahs]
  );

  // Load due assignment & today's already-saved slots whenever studentId or date changes
  useEffect(() => {
    if (!studentId || surahs.length === 0) return;
    const st = students.find((s) => s.id === studentId);
    setNextManuallyEdited(false);

    teacherApi
      .getStudentDue(studentId, date)
      .then(({ today_recitation, last_recitation }) => {
        setTodayRecord(today_recitation);

        // Determine Lawh (leave empty for brand new students who have no recitation today or prior assignment)
        if (today_recitation?.lawh_surah) {
          setLawh({
            surah: today_recitation.lawh_surah,
            from: today_recitation.lawh_from,
            to: today_recitation.lawh_to,
            grade: today_recitation.lawh_grade,
            rangeLabel: today_recitation.lawh_range_label ?? null,
          });
        } else if (last_recitation?.next_surah && last_recitation.next_from && last_recitation.next_to) {
          setLawh({
            surah: last_recitation.next_surah,
            from: last_recitation.next_from,
            to: last_recitation.next_to,
            grade: 'امتياز',
            rangeLabel: last_recitation.next_lawh_range_label ?? null,
          });
        } else {
          setLawh(EMPTY_SLOT);
        }

        // Due banner text
        if (last_recitation?.next_assignment) {
          setDueSummary(last_recitation.next_assignment);
        } else if (last_recitation?.next_surah && last_recitation.next_from && last_recitation.next_to) {
          const nm = surahs.find((q) => q.number === last_recitation.next_surah)?.name_ar ?? '';
          setDueSummary(`${nm} (من آية ${last_recitation.next_from} إلى ${last_recitation.next_to})`);
        } else {
          setDueSummary(null);
        }

        // Populate Madi 1..3 if saved today, otherwise auto-fill from last_recitation's next_madi1..3
        setMadi1(
          today_recitation?.madi1_surah
            ? {
                surah: today_recitation.madi1_surah,
                from: today_recitation.madi1_from,
                to: today_recitation.madi1_to,
                grade: today_recitation.madi1_grade,
              }
            : last_recitation?.next_madi1_surah
              ? {
                  surah: last_recitation.next_madi1_surah,
                  from: last_recitation.next_madi1_from ?? 1,
                  to: last_recitation.next_madi1_to ?? 1,
                  grade: 'امتياز',
                }
              : EMPTY_SLOT
        );
        setMadi2(
          today_recitation?.madi2_surah
            ? {
                surah: today_recitation.madi2_surah,
                from: today_recitation.madi2_from,
                to: today_recitation.madi2_to,
                grade: today_recitation.madi2_grade,
              }
            : last_recitation?.next_madi2_surah
              ? {
                  surah: last_recitation.next_madi2_surah,
                  from: last_recitation.next_madi2_from ?? 1,
                  to: last_recitation.next_madi2_to ?? 1,
                  grade: 'امتياز',
                }
              : EMPTY_SLOT
        );
        setMadi3(
          today_recitation?.madi3_surah
            ? {
                surah: today_recitation.madi3_surah,
                from: today_recitation.madi3_from,
                to: today_recitation.madi3_to,
                grade: today_recitation.madi3_grade,
              }
            : last_recitation?.next_madi3_surah
              ? {
                  surah: last_recitation.next_madi3_surah,
                  from: last_recitation.next_madi3_from ?? 1,
                  to: last_recitation.next_madi3_to ?? 1,
                  grade: 'امتياز',
                }
              : EMPTY_SLOT
        );

        // Next assignment (Lawh + 3 Madi)
        if (today_recitation?.next_surah || today_recitation?.next_madi1_surah) {
          setNextSurah(today_recitation.next_surah ?? null);
          setNextFrom(today_recitation.next_from ?? 1);
          setNextTo(today_recitation.next_to ?? 1);
          setNextLawhRangeLabel(today_recitation.next_lawh_range_label ?? null);
          setNextMadi1(
            today_recitation.next_madi1_surah
              ? {
                  surah: today_recitation.next_madi1_surah,
                  from: today_recitation.next_madi1_from ?? 1,
                  to: today_recitation.next_madi1_to ?? 1,
                  rangeLabel: today_recitation.next_madi1_range_label ?? null,
                }
              : EMPTY_NEXT_SLOT
          );
          setNextMadi2(
            today_recitation.next_madi2_surah
              ? {
                  surah: today_recitation.next_madi2_surah,
                  from: today_recitation.next_madi2_from ?? 1,
                  to: today_recitation.next_madi2_to ?? 1,
                  rangeLabel: today_recitation.next_madi2_range_label ?? null,
                }
              : EMPTY_NEXT_SLOT
          );
          setNextMadi3(
            today_recitation.next_madi3_surah
              ? {
                  surah: today_recitation.next_madi3_surah,
                  from: today_recitation.next_madi3_from ?? 1,
                  to: today_recitation.next_madi3_to ?? 1,
                  rangeLabel: today_recitation.next_madi3_range_label ?? null,
                }
              : EMPTY_NEXT_SLOT
          );
          setNextNote(today_recitation.next_assignment ?? '');
          setNextManuallyEdited(true);
        } else {
          setNextSurah(null);
          setNextFrom(null);
          setNextTo(null);
          setNextLawhRangeLabel(null);
          setNextMadi1(EMPTY_NEXT_SLOT);
          setNextMadi2(EMPTY_NEXT_SLOT);
          setNextMadi3(EMPTY_NEXT_SLOT);
          setNextNote('');
        }

        setNotes(today_recitation?.notes ?? '');
      })
      .catch(() => {});
  }, [studentId, date, students, surahs]);

  // Auto-suggest next assignment ("الجديد + الماضي 1..3") whenever slots change (unless teacher manually edited)
  useEffect(() => {
    if (!nextManuallyEdited && lawh.surah && lawh.to) {
      computeSuggestedNext(lawh.surah, lawh.from, lawh.to);
    }
  }, [lawh.surah, lawh.from, lawh.to, nextManuallyEdited, computeSuggestedNext]);

  useEffect(() => {
    if (!nextManuallyEdited && madi1.surah && madi1.to) {
      setNextMadi1(computeNextRange(surahs, madi1.surah, madi1.from, madi1.to));
    }
  }, [madi1.surah, madi1.from, madi1.to, nextManuallyEdited, surahs]);

  useEffect(() => {
    if (!nextManuallyEdited && madi2.surah && madi2.to) {
      setNextMadi2(computeNextRange(surahs, madi2.surah, madi2.from, madi2.to));
    }
  }, [madi2.surah, madi2.from, madi2.to, nextManuallyEdited, surahs]);

  useEffect(() => {
    if (!nextManuallyEdited && madi3.surah && madi3.to) {
      setNextMadi3(computeNextRange(surahs, madi3.surah, madi3.from, madi3.to));
    }
  }, [madi3.surah, madi3.from, madi3.to, nextManuallyEdited, surahs]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.student_code.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  useEffect(() => {
    if (filteredStudents.length > 0 && !filteredStudents.some((s) => s.id === studentId)) {
      setStudentId(filteredStudents[0]!.id);
    }
  }, [filteredStudents, studentId]);

  const selectedStudent = students.find((s) => s.id === studentId);
  const selectedLawhSurah = surahs.find((s) => s.number === lawh.surah);
  const isAtEndOfSurah =
    Boolean(selectedLawhSurah) && lawh.to === selectedLawhSurah?.ayah_count;

  const buildNextSummary = () => {
    if (nextNote.trim()) return nextNote.trim();
    const parts: string[] = [];
    if (nextSurah && nextFrom && nextTo) {
      const m = surahs.find((s) => s.number === nextSurah);
      parts.push(
        nextLawhRangeLabel
          ? `اللوح: ${nextLawhRangeLabel}`
          : `اللوح: ${m?.name_ar ?? nextSurah} (${nextFrom}-${nextTo})`
      );
    }
    if (nextMadi1.surah && nextMadi1.from && nextMadi1.to) {
      const m = surahs.find((s) => s.number === nextMadi1.surah);
      parts.push(
        nextMadi1.rangeLabel
          ? `ماضي 1: ${nextMadi1.rangeLabel}`
          : `ماضي 1: ${m?.name_ar ?? nextMadi1.surah} (${nextMadi1.from}-${nextMadi1.to})`
      );
    }
    if (nextMadi2.surah && nextMadi2.from && nextMadi2.to) {
      const m = surahs.find((s) => s.number === nextMadi2.surah);
      parts.push(
        nextMadi2.rangeLabel
          ? `ماضي 2: ${nextMadi2.rangeLabel}`
          : `ماضي 2: ${m?.name_ar ?? nextMadi2.surah} (${nextMadi2.from}-${nextMadi2.to})`
      );
    }
    if (nextMadi3.surah && nextMadi3.from && nextMadi3.to) {
      const m = surahs.find((s) => s.number === nextMadi3.surah);
      parts.push(
        nextMadi3.rangeLabel
          ? `ماضي 3: ${nextMadi3.rangeLabel}`
          : `ماضي 3: ${m?.name_ar ?? nextMadi3.surah} (${nextMadi3.from}-${nextMadi3.to})`
      );
    }
    return parts.length > 0 ? parts.join(' | ') : undefined;
  };

  const handleSaveSingleSlot = async (
    slot: 'lawh' | 'madi1' | 'madi2' | 'madi3' | 'next',
    slotErrors?: SlotErrorStats
  ) => {
    if (!studentId || savingSlot) return;
    setSavingSlot(slot);
    try {
      let res;
      if (slot === 'lawh') {
        res = await teacherApi.saveRecitationSlot({
          student_id: studentId,
          date,
          slot: 'lawh',
          surah: lawh.surah,
          from: lawh.from,
          to: lawh.to,
          grade: lawh.grade,
          range_label: lawh.rangeLabel ?? null,
          slot_errors: slotErrors,
        });
      } else if (slot === 'madi1' || slot === 'madi2' || slot === 'madi3') {
        const val = slot === 'madi1' ? madi1 : slot === 'madi2' ? madi2 : madi3;
        res = await teacherApi.saveRecitationSlot({
          student_id: studentId,
          date,
          slot,
          surah: val.surah,
          from: val.from,
          to: val.to,
          grade: val.grade,
          range_label: val.rangeLabel ?? null,
          slot_errors: slotErrors,
        });
      } else {
        res = await teacherApi.saveRecitationSlot({
          student_id: studentId,
          date,
          slot: 'next',
          next_surah: nextSurah,
          next_from: nextFrom,
          next_to: nextTo,
          next_lawh_range_label: nextLawhRangeLabel,
          next_madi1_surah: nextMadi1.surah,
          next_madi1_from: nextMadi1.from,
          next_madi1_to: nextMadi1.to,
          next_madi1_range_label: nextMadi1.rangeLabel ?? null,
          next_madi2_surah: nextMadi2.surah,
          next_madi2_from: nextMadi2.from,
          next_madi2_to: nextMadi2.to,
          next_madi2_range_label: nextMadi2.rangeLabel ?? null,
          next_madi3_surah: nextMadi3.surah,
          next_madi3_from: nextMadi3.from,
          next_madi3_to: nextMadi3.to,
          next_madi3_range_label: nextMadi3.rangeLabel ?? null,
          next_assignment: buildNextSummary(),
        });
      }

      const slotNames = {
        lawh: isAr ? 'اللوح' : 'Lawh',
        madi1: isAr ? 'ماضي 1' : 'Madi 1',
        madi2: isAr ? 'ماضي 2' : 'Madi 2',
        madi3: isAr ? 'ماضي 3' : 'Madi 3',
        next: isAr ? 'الجديد القادم' : 'Next Assignment',
      };
      showToast(isAr ? `تم حفظ ${slotNames[slot]} بنجاح` : `${slotNames[slot]} saved`);
      if (slot !== 'next') {
        setPostSaveSlot(slot);
      } else {
        setPostSaveSlot(null);
      }

      // Refresh due/today state + attendance
      teacherApi.getStudentDue(studentId, date).then((d) => setTodayRecord(d.today_recitation)).catch(() => {});
      teacherApi.getDailyAttendance(date).then(setAttendance).catch(() => {});

      if (slot === 'lawh' && res.reached_end_of_surah && selectedStudent) {
        setExamPrompt({
          studentId: selectedStudent.id,
          studentName: selectedStudent.name,
          surahNumber: res.surah_number,
          surahName: res.surah_name,
        });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر الحفظ', 'error');
    } finally {
      setSavingSlot(null);
    }
  };

  const handleSubmitAll = async (e: FormEvent) => {
    e.preventDefault();
    if (!studentId) {
      showToast(isAr ? 'يرجى اختيار الطالب أولاً' : 'Please select a student', 'error');
      return;
    }
    if (lawh.surah && (!lawh.from || !lawh.to || !lawh.grade)) {
      showToast(isAr ? 'يرجى إكمال بيانات اللوح (الآيات والتقدير)' : 'Please complete Lawh fields', 'error');
      return;
    }
    const hasAnyData =
      Boolean(lawh.surah) ||
      Boolean(madi1.surah) ||
      Boolean(madi2.surah) ||
      Boolean(madi3.surah) ||
      Boolean(nextSurah) ||
      Boolean(nextMadi1.surah) ||
      Boolean(nextNote.trim()) ||
      Boolean(notes.trim());
    if (!hasAnyData) {
      showToast(isAr ? 'اختر اللوح أو الماضي أو الواجب القادم على الأقل' : 'Please fill at least one slot', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await teacherApi.createRecitation({
        student_id: studentId,
        date,
        lawh_surah: lawh.surah,
        lawh_from: lawh.from,
        lawh_to: lawh.to,
        lawh_grade: lawh.grade,
        lawh_range_label: lawh.rangeLabel ?? null,
        madi1_surah: madi1.surah,
        madi1_from: madi1.from,
        madi1_to: madi1.to,
        madi1_grade: madi1.grade,
        madi1_range_label: madi1.rangeLabel ?? null,
        madi2_surah: madi2.surah,
        madi2_from: madi2.from,
        madi2_to: madi2.to,
        madi2_grade: madi2.grade,
        madi2_range_label: madi2.rangeLabel ?? null,
        madi3_surah: madi3.surah,
        madi3_from: madi3.from,
        madi3_to: madi3.to,
        madi3_grade: madi3.grade,
        madi3_range_label: madi3.rangeLabel ?? null,
        next_surah: nextSurah,
        next_from: nextFrom,
        next_to: nextTo,
        next_lawh_range_label: nextLawhRangeLabel,
        next_madi1_surah: nextMadi1.surah,
        next_madi1_from: nextMadi1.from,
        next_madi1_to: nextMadi1.to,
        next_madi1_range_label: nextMadi1.rangeLabel ?? null,
        next_madi2_surah: nextMadi2.surah,
        next_madi2_from: nextMadi2.from,
        next_madi2_to: nextMadi2.to,
        next_madi2_range_label: nextMadi2.rangeLabel ?? null,
        next_madi3_surah: nextMadi3.surah,
        next_madi3_from: nextMadi3.from,
        next_madi3_to: nextMadi3.to,
        next_madi3_range_label: nextMadi3.rangeLabel ?? null,
        next_assignment: buildNextSummary(),
        notes: notes.trim() || undefined,
      });

      showToast(isAr ? 'تم حفظ التسميع بالكامل بنجاح' : 'Full recitation saved');
      teacherApi.getStudentDue(studentId, date).then((d) => setTodayRecord(d.today_recitation)).catch(() => {});
      teacherApi.getDailyAttendance(date).then(setAttendance).catch(() => {});

      if (res.reached_end_of_surah && selectedStudent) {
        setExamPrompt({
          studentId: selectedStudent.id,
          studentName: selectedStudent.name,
          surahNumber: res.surah_number,
          surahName: res.surah_name,
        });
      } else {
        setExamPrompt(null);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ التسميع', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-4xl">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {isAr ? 'نموذج التسميع اليومي السريع' : 'Quick Daily Recitation Form'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAr
              ? 'يمكنك حفظ كل تقدير لوحده (اللوح أو الماضي) ثم استكمال الباقي لاحقاً في نفس اليوم'
              : 'Save each slot independently (Lawh, Madi 1/2/3, or Next Assignment) anytime during the day'}
          </p>
        </div>

        {attendance && (
          <Card className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  {isAr ? `إحصائيات يوم ${attendance.date}:` : `Attendance (${attendance.date}):`}
                </span>
                <Badge variant="emerald">
                  <UserCheck className="w-3.5 h-3.5 me-1" />
                  {isAr ? `حضر: ${attendance.present_count}` : `Present: ${attendance.present_count}`}
                </Badge>
                <Badge variant="red">
                  <UserX className="w-3.5 h-3.5 me-1" />
                  {isAr ? `غياب: ${attendance.absent_count}` : `Absent: ${attendance.absent_count}`}
                </Badge>
                <Badge variant="slate">{attendance.attendance_rate}%</Badge>
              </div>
              {attendance.absent_count > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowAbsentList((v) => !v)}
                >
                  {showAbsentList
                    ? isAr
                      ? 'إخفاء الغائبين'
                      : 'Hide Absent'
                    : isAr
                      ? `عرض الغائبين (${attendance.absent_count})`
                      : `Show Absent (${attendance.absent_count})`}
                </Button>
              )}
            </div>
            {showAbsentList && attendance.absent.length > 0 && (
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
                {attendance.absent.map((st) => (
                  <button
                    key={st.student_id}
                    type="button"
                    onClick={() => {
                      setStudentSearch('');
                      setStudentId(st.student_id);
                    }}
                    className="text-xs px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-300 border border-red-200 dark:border-red-800 hover:bg-red-100 cursor-pointer"
                  >
                    {st.name} ({st.student_code})
                  </button>
                ))}
              </div>
            )}
          </Card>
        )}

        {(isAtEndOfSurah || examPrompt) && selectedStudent && selectedLawhSurah && (
          <Card className="p-4 bg-amber-50 border-amber-300 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#D97706] text-white flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-amber-950">
                  {isAr
                    ? `وصل الطالب لنهاية سورة ${examPrompt?.surahName ?? selectedLawhSurah.name_ar}!`
                    : `Student finished ${examPrompt?.surahName ?? selectedLawhSurah.name_ar}!`}
                </div>
                <div className="text-xs text-amber-800">
                  {isAr
                    ? 'يمكنك الآن إجراء اختبار السورة الذكي أو اختيار سورة جديدة في خانة الجديد'
                    : 'Run a smart Surah exam or pick the next Surah below'}
                </div>
              </div>
            </div>
            <Button
              variant="gold"
              onClick={() => {
                setExamPrompt({
                  studentId: selectedStudent.id,
                  studentName: selectedStudent.name,
                  surahNumber: selectedLawhSurah.number,
                  surahName: selectedLawhSurah.name_ar,
                });
                setShowExamModal(true);
              }}
            >
              <Award className="w-4 h-4" />
              {isAr ? 'بدء اختبار السورة' : 'Start Surah Exam'}
            </Button>
          </Card>
        )}

        {loading ? (
          <Skeleton className="h-96 w-full" />
        ) : (
          <Card className="p-6">
            <form onSubmit={handleSubmitAll} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div className="relative">
                  <Input
                    label={isAr ? 'بحث بالاسم أو الكود' : 'Search Student / Code'}
                    placeholder={isAr ? 'اكتب الاسم أو ALW-...' : 'Name, ALW-..., or phone'}
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    className="ps-9"
                  />
                  <Search className="w-4 h-4 text-slate-400 absolute start-3 top-10" />
                </div>

                <Select
                  label={isAr ? `الطالب (${filteredStudents.length})` : `Student (${filteredStudents.length})`}
                  value={studentId}
                  onChange={(e) => setStudentId(Number(e.target.value))}
                  required
                >
                  {filteredStudents.length === 0 ? (
                    <option value="">{isAr ? 'لا يوجد طلاب مطابقون' : 'No matching students'}</option>
                  ) : (
                    filteredStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.student_code})
                      </option>
                    ))
                  )}
                </Select>

                <Input
                  label={isAr ? 'التاريخ' : 'Date'}
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              {dueSummary && (
                <div className="rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 px-4 py-3 flex items-center gap-2.5 text-sm text-sky-900 dark:text-sky-200">
                  <BookMarked className="w-4 h-4 text-sky-700 shrink-0" />
                  <span>
                    <strong>{isAr ? 'المطلوب على الطالب اليوم: ' : 'Due Today: '}</strong>
                    {dueSummary}
                  </span>
                </div>
              )}

              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                  <h3 className="font-extrabold text-base text-[#065F46] dark:text-emerald-400">
                    {isAr
                      ? 'أولاً: التسميع والمراجعة اليوم (مع التقييم وعداد الأخطاء)'
                      : '1. Daily Recitation & Revision (With Grading)'}
                  </h3>
                </div>

                <SurahAyahSelector
                  title={isAr ? 'اللوح الجديد (ما يسمّعه الطالب اليوم — اختياري)' : 'New Lawh (Today Recitation - Optional)'}
                  surahs={surahs}
                  value={lawh}
                  onChange={setLawh}
                  accent="emerald"
                  enableFlexibleModes
                  gradingRules={gradingRules}
                  isSaved={Boolean(todayRecord?.lawh_surah)}
                  savingSlot={savingSlot === 'lawh'}
                  onSaveSlot={(errs) => void handleSaveSingleSlot('lawh', errs)}
                />

                <SurahAyahSelector
                  title={isAr ? 'الماضي القريب — ماضي 1 (اختياري)' : 'Recent Revision — Madi 1'}
                  surahs={surahs}
                  value={madi1}
                  onChange={setMadi1}
                  accent="gold"
                  enableFlexibleModes
                  gradingRules={gradingRules}
                  isSaved={Boolean(todayRecord?.madi1_surah)}
                  savingSlot={savingSlot === 'madi1'}
                  onSaveSlot={(errs) => void handleSaveSingleSlot('madi1', errs)}
                />

                <SurahAyahSelector
                  title={isAr ? 'الماضي البعيد — ماضي 2 (سورة / نطاق / جزء)' : 'Far Revision — Madi 2'}
                  surahs={surahs}
                  value={madi2}
                  onChange={setMadi2}
                  accent="gold"
                  enableFlexibleModes
                  gradingRules={gradingRules}
                  isSaved={Boolean(todayRecord?.madi2_surah)}
                  savingSlot={savingSlot === 'madi2'}
                  onSaveSlot={(errs) => void handleSaveSingleSlot('madi2', errs)}
                />

                <SurahAyahSelector
                  title={isAr ? 'الماضي البعيد جداً — ماضي 3 (سورة / نطاق / جزء)' : 'Very Far Revision — Madi 3'}
                  surahs={surahs}
                  value={madi3}
                  onChange={setMadi3}
                  accent="gold"
                  enableFlexibleModes
                  gradingRules={gradingRules}
                  isSaved={Boolean(todayRecord?.madi3_surah)}
                  savingSlot={savingSlot === 'madi3'}
                  onSaveSlot={(errs) => void handleSaveSingleSlot('madi3', errs)}
                />
              </div>

              <div className="rounded-2xl border-2 border-sky-300 dark:border-sky-800 bg-sky-50/40 dark:bg-sky-950/20 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-extrabold text-sm text-sky-950 dark:text-sky-200">
                        {isAr
                          ? 'ثانياً: الواجب الجديد للحصة القادمة (تكليف فقط — بدون تقييم)'
                          : '2. Next Session Assignment (No Grade)'}
                      </h4>
                      {todayRecord?.next_assignment && (
                        <Badge variant="blue">
                          <CheckCircle2 className="w-3 h-3 me-1" />
                          {isAr ? 'محفوظ اليوم' : 'Saved'}
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-sky-800 dark:text-sky-300 mt-0.5">
                      {isAr
                        ? 'هذا هو الجديد الذي سيحفظه الطالب للمرة القادمة (يُحسب تلقائياً أو اختر السورة والآيات)'
                        : 'Assignment for next session (auto-suggested or choose Surah & Ayahs)'}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={savingSlot === 'next'}
                    onClick={() => void handleSaveSingleSlot('next')}
                  >
                    {savingSlot === 'next'
                      ? isAr
                        ? 'جاري الحفظ...'
                        : 'Saving...'
                      : isAr
                        ? 'حفظ الواجب الجديد'
                        : 'Save Assignment'}
                  </Button>
                </div>

                <div className="space-y-3">
                  <NextSlotRow
                    title={isAr ? 'اللوح الجديد (الحفظ القادم)' : 'New Lawh'}
                    surahs={surahs}
                    value={{ surah: nextSurah, from: nextFrom, to: nextTo, rangeLabel: nextLawhRangeLabel }}
                    allowEmpty
                    enableFlexibleModes
                    isAr={isAr}
                    onChange={(val) => {
                      setNextManuallyEdited(true);
                      setNextSurah(val.surah);
                      setNextFrom(val.from);
                      setNextTo(val.to);
                      setNextLawhRangeLabel(val.rangeLabel ?? null);
                    }}
                  />
                  <NextSlotRow
                    title={isAr ? 'ماضي 1 الجديد (الماضي القريب)' : 'Next Madi 1'}
                    surahs={surahs}
                    value={nextMadi1}
                    enableFlexibleModes
                    isAr={isAr}
                    onChange={(val) => {
                      setNextManuallyEdited(true);
                      setNextMadi1(val);
                    }}
                  />
                  <NextSlotRow
                    title={isAr ? 'ماضي 2 الجديد (اختياري)' : 'Next Madi 2'}
                    surahs={surahs}
                    value={nextMadi2}
                    enableFlexibleModes
                    isAr={isAr}
                    onChange={(val) => {
                      setNextManuallyEdited(true);
                      setNextMadi2(val);
                    }}
                  />
                  <NextSlotRow
                    title={isAr ? 'ماضي 3 الجديد (اختياري)' : 'Next Madi 3'}
                    surahs={surahs}
                    value={nextMadi3}
                    enableFlexibleModes
                    isAr={isAr}
                    onChange={(val) => {
                      setNextManuallyEdited(true);
                      setNextMadi3(val);
                    }}
                  />
                </div>

                <Input
                  label={isAr ? 'ملاحظة إضافية للواجب الجديد (اختياري)' : 'Extra note for next assignment (optional)'}
                  placeholder={isAr ? 'تُملأ تلقائياً من السورة والآيات إذا تُركت فارغة' : 'Auto-filled from Surah & Ayahs if empty'}
                  value={nextNote}
                  onChange={(e) => {
                    setNextManuallyEdited(true);
                    setNextNote(e.target.value);
                  }}
                />
              </div>

              <Input
                label={isAr ? 'ملاحظات المعلم (اختياري)' : 'Teacher Notes (Optional)'}
                placeholder={
                  isAr ? 'مثال: أحكام النون الساكنة ممتازة...' : 'e.g., Tajweed rules are great...'
                }
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />

              <div className="flex justify-end">
                <Button type="submit" size="lg" disabled={submitting}>
                  <CheckCircle2 className="w-5 h-5" />
                  {submitting
                    ? isAr
                      ? 'جاري الحفظ...'
                      : 'Saving...'
                    : isAr
                      ? 'حفظ جميع الخانات دفعة واحدة'
                      : 'Save All Slots'}
                </Button>
              </div>
            </form>
          </Card>
        )}

        {todayRecord && (
          <Card className="p-5 space-y-3 border-emerald-200 dark:border-emerald-800">
            <h3 className="font-extrabold text-sm text-[#065F46] dark:text-emerald-400">
              {isAr ? `ملخص تقييمات اليوم (${todayRecord.date})` : `Today's Evaluation Summary (${todayRecord.date})`}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
              {todayRecord.lawh_surah && (
                <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                  <div className="font-bold text-emerald-900 dark:text-emerald-300">اللوح الجديد</div>
                  <div>{todayRecord.lawh_range_label || `${todayRecord.lawh_surah_name} (${todayRecord.lawh_from}-${todayRecord.lawh_to})`}</div>
                  <Badge variant="emerald">{todayRecord.lawh_grade}</Badge>
                </div>
              )}
              {todayRecord.madi1_surah && (
                <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                  <div className="font-bold text-amber-900 dark:text-amber-300">الماضي القريب</div>
                  <div>{todayRecord.madi1_range_label || `${todayRecord.madi1_surah_name} (${todayRecord.madi1_from}-${todayRecord.madi1_to})`}</div>
                  <Badge variant="gold">{todayRecord.madi1_grade}</Badge>
                </div>
              )}
              {todayRecord.madi2_surah && (
                <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                  <div className="font-bold text-amber-900 dark:text-amber-300">الماضي البعيد</div>
                  <div>{todayRecord.madi2_range_label || `${todayRecord.madi2_surah_name} (${todayRecord.madi2_from}-${todayRecord.madi2_to})`}</div>
                  <Badge variant="gold">{todayRecord.madi2_grade}</Badge>
                </div>
              )}
              {todayRecord.madi3_surah && (
                <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                  <div className="font-bold text-amber-900 dark:text-amber-300">الماضي البعيد جداً</div>
                  <div>{todayRecord.madi3_range_label || `${todayRecord.madi3_surah_name} (${todayRecord.madi3_from}-${todayRecord.madi3_to})`}</div>
                  <Badge variant="gold">{todayRecord.madi3_grade}</Badge>
                </div>
              )}
            </div>
          </Card>
        )}
      </div>

      {postSaveSlot && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <Card className="w-full max-w-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-[#065F46] dark:text-emerald-400">
                {postSaveSlot === 'lawh'
                  ? 'تم حفظ تقييم اللوح — حدّد اللوح الجديد القادم للطالب:'
                  : postSaveSlot === 'madi1'
                    ? 'تم حفظ الماضي القريب — حدّد الماضي القريب القادم:'
                    : postSaveSlot === 'madi2'
                      ? 'تم حفظ الماضي البعيد — حدّد الماضي البعيد القادم:'
                      : 'تم حفظ الماضي البعيد جداً — حدّد الواجب القادم:'}
              </h3>
              <button
                type="button"
                onClick={() => setPostSaveSlot(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            {postSaveSlot === 'lawh' && (
              <NextSlotRow
                title="اللوح الجديد القادم"
                surahs={surahs}
                value={{ surah: nextSurah, from: nextFrom, to: nextTo, rangeLabel: nextLawhRangeLabel }}
                allowEmpty
                enableFlexibleModes
                isAr={isAr}
                onChange={(val) => {
                  setNextManuallyEdited(true);
                  setNextSurah(val.surah);
                  setNextFrom(val.from);
                  setNextTo(val.to);
                  setNextLawhRangeLabel(val.rangeLabel ?? null);
                }}
              />
            )}
            {postSaveSlot === 'madi1' && (
              <NextSlotRow
                title="الماضي القريب القادم"
                surahs={surahs}
                value={nextMadi1}
                enableFlexibleModes
                isAr={isAr}
                onChange={(val) => {
                  setNextManuallyEdited(true);
                  setNextMadi1(val);
                }}
              />
            )}
            {postSaveSlot === 'madi2' && (
              <NextSlotRow
                title="الماضي البعيد القادم"
                surahs={surahs}
                value={nextMadi2}
                enableFlexibleModes
                isAr={isAr}
                onChange={(val) => {
                  setNextManuallyEdited(true);
                  setNextMadi2(val);
                }}
              />
            )}
            {postSaveSlot === 'madi3' && (
              <NextSlotRow
                title="الماضي البعيد جداً القادم"
                surahs={surahs}
                value={nextMadi3}
                enableFlexibleModes
                isAr={isAr}
                onChange={(val) => {
                  setNextManuallyEdited(true);
                  setNextMadi3(val);
                }}
              />
            )}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setPostSaveSlot(null)}>
                إغلاق
              </Button>
              <Button
                type="button"
                disabled={savingSlot === 'next'}
                onClick={() => void handleSaveSingleSlot('next')}
                className="alwah-shimmer-btn"
              >
                {savingSlot === 'next' ? 'جاري الحفظ...' : 'حفظ الواجب القادم'}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {showExamModal && examPrompt && (
        <SurahExamModal
          studentId={examPrompt.studentId}
          studentName={examPrompt.studentName}
          surahNumber={examPrompt.surahNumber}
          surahName={examPrompt.surahName}
          onClose={() => setShowExamModal(false)}
          onSaved={() => {
            setExamPrompt(null);
            setShowExamModal(false);
          }}
        />
      )}
    </DashboardLayout>
  );
}
