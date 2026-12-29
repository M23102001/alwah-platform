import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Award, BookMarked, BookOpen, CheckCircle2, ClipboardCheck, History, Search } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { quranApi } from '../services/quran.api';
import { teacherApi } from '../services/teacher.api';
import type { DailyRecitation, GradingRules, SurahMeta, TeacherStudent } from '../types';
import { computeNextRange, getRubRangeForJuz, QURAN_JUZ_LIST } from '../utils/quranJuz';
import { SurahAyahSelector, type RecitationSlotValue, type SlotErrorStats } from './SurahAyahSelector';
import { SurahExamModal } from './SurahExamModal';
import { Badge, Button, Card, Input, Skeleton } from './ui';

const EMPTY_SLOT: RecitationSlotValue = { surah: null, from: null, to: null, grade: null };

interface NextSlotRange {
  surah: number | null;
  from: number | null;
  to: number | null;
}

const EMPTY_NEXT: NextSlotRange = { surah: null, from: null, to: null };

export function SessionStudentEvaluationPanel({
  onClose,
  onOpenSurahInMushaf,
}: {
  onClose: () => void;
  onOpenSurahInMushaf?: (surahNumber: number) => void;
}) {
  const { showToast } = useToast();
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [students, setStudents] = useState<TeacherStudent[]>([]);
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [gradingRules, setGradingRules] = useState<GradingRules | undefined>(undefined);
  const [loadingInit, setLoadingInit] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null);

  const [loadingDue, setLoadingDue] = useState(false);
  const [lastRecitation, setLastRecitation] = useState<(DailyRecitation & { next_surah_name?: string | null }) | null>(null);
  const [recentRecitations, setRecentRecitations] = useState<DailyRecitation[]>([]);

  const [lawh, setLawh] = useState<RecitationSlotValue>(EMPTY_SLOT);
  const [madi1, setMadi1] = useState<RecitationSlotValue>(EMPTY_SLOT);
  const [madi2, setMadi2] = useState<RecitationSlotValue>(EMPTY_SLOT);
  const [madi3, setMadi3] = useState<RecitationSlotValue>(EMPTY_SLOT);
  const [notes, setNotes] = useState('');

  // Next assignment (4 slots: الجديد + ماضي قريب + ماضي بعيد + ماضي بعيد جداً)
  const [nextSurah, setNextSurah] = useState<number | null>(null);
  const [nextFrom, setNextFrom] = useState<number | null>(1);
  const [nextTo, setNextTo] = useState<number | null>(10);
  const [nextMadi1, setNextMadi1] = useState<NextSlotRange>(EMPTY_NEXT);
  const [nextMadi2, setNextMadi2] = useState<NextSlotRange>(EMPTY_NEXT);
  const [nextMadi3, setNextMadi3] = useState<NextSlotRange>(EMPTY_NEXT);

  // Juz & Rub' quick selector
  const [pickedJuz, setPickedJuz] = useState<number>(1);
  const [pickedRub, setPickedRub] = useState<number>(1);

  const [savingSlot, setSavingSlot] = useState<string | null>(null);
  const [savedSlots, setSavedSlots] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<'lawh' | 'madi1' | 'madi2' | 'madi3' | 'next' | 'history'>('lawh');
  const [showExamModal, setShowExamModal] = useState(false);

  useEffect(() => {
    Promise.all([
      teacherApi.listStudents(),
      quranApi.listSurahs(),
      teacherApi.getGradingSettings().catch(() => null),
    ])
      .then(([stuRes, surahRes, gradeRes]) => {
        setStudents(stuRes.students);
        setSurahs(surahRes.surahs);
        if (gradeRes?.rules) setGradingRules(gradeRes.rules);
        if (stuRes.students.length > 0) {
          setSelectedStudentId(stuRes.students[0]!.id);
        }
      })
      .catch(() => {
        showToast('تعذر تحميل بيانات الطلاب والسور', 'error');
      })
      .finally(() => setLoadingInit(false));
  }, []);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) ?? null,
    [students, selectedStudentId]
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.student_code.toLowerCase().includes(q) ||
        (s.class_name ?? '').toLowerCase().includes(q)
    );
  }, [students, search]);

  const surahName = (num?: number | null) => {
    if (!num) return null;
    return surahs.find((s) => s.number === num)?.name_ar ?? `سورة ${num}`;
  };

  useEffect(() => {
    if (!selectedStudentId) return;
    setLoadingDue(true);
    setSavedSlots({});
    Promise.all([
      teacherApi.getStudentDue(selectedStudentId, today),
      teacherApi.getStudentRecitations(selectedStudentId).catch(() => ({ recitations: [] })),
    ])
      .then(([dueRes, recRes]) => {
        const t = dueRes.today_recitation;
        const l = dueRes.last_recitation;
        setLastRecitation(l);
        setRecentRecitations(recRes.recitations.slice(0, 8));

        const fallbackSurah = selectedStudent?.current_surah ?? 1;
        const lVal: RecitationSlotValue = {
          surah: t?.lawh_surah ?? l?.next_surah ?? fallbackSurah,
          from: t?.lawh_from ?? l?.next_from ?? 1,
          to: t?.lawh_to ?? l?.next_to ?? 10,
          grade: t?.lawh_grade ?? null,
        };
        const m1Val: RecitationSlotValue = {
          surah: t?.madi1_surah ?? l?.next_madi1_surah ?? null,
          from: t?.madi1_from ?? l?.next_madi1_from ?? null,
          to: t?.madi1_to ?? l?.next_madi1_to ?? null,
          grade: t?.madi1_grade ?? null,
        };
        const m2Val: RecitationSlotValue = {
          surah: t?.madi2_surah ?? l?.next_madi2_surah ?? null,
          from: t?.madi2_from ?? l?.next_madi2_from ?? null,
          to: t?.madi2_to ?? l?.next_madi2_to ?? null,
          grade: t?.madi2_grade ?? null,
          rangeLabel: t?.madi2_range_label ?? l?.next_madi2_range_label ?? null,
        };
        const m3Val: RecitationSlotValue = {
          surah: t?.madi3_surah ?? l?.next_madi3_surah ?? null,
          from: t?.madi3_from ?? l?.next_madi3_from ?? null,
          to: t?.madi3_to ?? l?.next_madi3_to ?? null,
          grade: t?.madi3_grade ?? null,
          rangeLabel: t?.madi3_range_label ?? l?.next_madi3_range_label ?? null,
        };

        setLawh(lVal);
        setMadi1(m1Val);
        setMadi2(m2Val);
        setMadi3(m3Val);
        setNotes(t?.notes ?? '');

        // Auto-continuity for all 4 next assignment slots
        if (t?.next_surah) {
          setNextSurah(t.next_surah);
          setNextFrom(t.next_from ?? 1);
          setNextTo(t.next_to ?? 10);
        } else {
          const autoL = computeNextRange(surahs, lVal.surah, lVal.from, lVal.to);
          setNextSurah(autoL.surah ?? fallbackSurah);
          setNextFrom(autoL.from ?? 1);
          setNextTo(autoL.to ?? 10);
        }

        setNextMadi1(
          t?.next_madi1_surah
            ? { surah: t.next_madi1_surah, from: t.next_madi1_from ?? 1, to: t.next_madi1_to ?? 10 }
            : computeNextRange(surahs, m1Val.surah, m1Val.from, m1Val.to)
        );
        setNextMadi2(
          t?.next_madi2_surah
            ? { surah: t.next_madi2_surah, from: t.next_madi2_from ?? 1, to: t.next_madi2_to ?? 10 }
            : computeNextRange(surahs, m2Val.surah, m2Val.from, m2Val.to)
        );
        setNextMadi3(
          t?.next_madi3_surah
            ? { surah: t.next_madi3_surah, from: t.next_madi3_from ?? 1, to: t.next_madi3_to ?? 10 }
            : computeNextRange(surahs, m3Val.surah, m3Val.from, m3Val.to)
        );

        setSavedSlots({
          lawh: Boolean(t?.lawh_grade),
          madi1: Boolean(t?.madi1_grade),
          madi2: Boolean(t?.madi2_grade),
          madi3: Boolean(t?.madi3_grade),
          next: Boolean(t?.next_surah),
        });
      })
      .catch(() => {
        showToast('تعذر تحميل مقرر الطالب وتقييماته', 'error');
      })
      .finally(() => setLoadingDue(false));
  }, [selectedStudentId, today, surahs.length]);

  const applyJuzRubToActiveTab = () => {
    const res = getRubRangeForJuz(surahs, pickedJuz, pickedRub);
    if (!res) return;
    if (activeTab === 'lawh') setLawh({ ...lawh, surah: res.surah, from: res.from, to: res.to });
    else if (activeTab === 'madi1') setMadi1({ ...madi1, surah: res.surah, from: res.from, to: res.to });
    else if (activeTab === 'madi2') setMadi2({ ...madi2, surah: res.surah, from: res.from, to: res.to, rangeLabel: res.label });
    else if (activeTab === 'madi3') setMadi3({ ...madi3, surah: res.surah, from: res.from, to: res.to, rangeLabel: res.label });
    else if (activeTab === 'next') {
      setNextSurah(res.surah);
      setNextFrom(res.from);
      setNextTo(res.to);
    }
    showToast(`تم تطبيق ${res.label} (${surahName(res.surah)} ${res.from}-${res.to})`);
  };

  const handleSaveSlot = async (
    slot: 'lawh' | 'madi1' | 'madi2' | 'madi3',
    val: RecitationSlotValue,
    errors: SlotErrorStats
  ) => {
    if (!selectedStudentId) return;
    if (!val.surah || !val.from || !val.to || !val.grade) {
      showToast('اختر السورة ونطاق الآيات والتقييم أولاً', 'error');
      return;
    }
    setSavingSlot(slot);
    try {
      await teacherApi.saveRecitationSlot({
        student_id: selectedStudentId,
        date: today,
        slot,
        surah: val.surah,
        from: val.from,
        to: val.to,
        grade: val.grade,
        range_label: val.rangeLabel ?? null,
        slot_errors: errors,
        notes,
      });
      setSavedSlots((prev) => ({ ...prev, [slot]: true }));

      // Auto-advance next range for this slot
      const nxt = computeNextRange(surahs, val.surah, val.from, val.to);
      if (slot === 'lawh' && nxt.surah) {
        setNextSurah(nxt.surah);
        setNextFrom(nxt.from);
        setNextTo(nxt.to);
      } else if (slot === 'madi1' && nxt.surah) {
        setNextMadi1(nxt);
      } else if (slot === 'madi2' && nxt.surah) {
        setNextMadi2(nxt);
      } else if (slot === 'madi3' && nxt.surah) {
        setNextMadi3(nxt);
      }

      showToast('تم حفظ التقييم واقتراح المقرر التالي تلقائياً');
      const recRes = await teacherApi.getStudentRecitations(selectedStudentId).catch(() => null);
      if (recRes) setRecentRecitations(recRes.recitations.slice(0, 8));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ التقييم', 'error');
    } finally {
      setSavingSlot(null);
    }
  };

  const handleSaveNext = async () => {
    if (!selectedStudentId || !nextSurah) {
      showToast('اختر السورة الجديدة أولاً', 'error');
      return;
    }
    setSavingSlot('next');
    try {
      await teacherApi.saveRecitationSlot({
        student_id: selectedStudentId,
        date: today,
        slot: 'next',
        next_surah: nextSurah,
        next_from: nextFrom ?? 1,
        next_to: nextTo ?? 10,
        next_madi1_surah: nextMadi1.surah,
        next_madi1_from: nextMadi1.from,
        next_madi1_to: nextMadi1.to,
        next_madi2_surah: nextMadi2.surah,
        next_madi2_from: nextMadi2.from,
        next_madi2_to: nextMadi2.to,
        next_madi3_surah: nextMadi3.surah,
        next_madi3_from: nextMadi3.from,
        next_madi3_to: nextMadi3.to,
        notes,
      });
      setSavedSlots((prev) => ({ ...prev, next: true }));
      showToast('تم حفظ الواجب القادم (اللوح والماضي) للطالب بنجاح');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ الواجب القادم', 'error');
    } finally {
      setSavingSlot(null);
    }
  };

  const handleSaveNotes = async () => {
    if (!selectedStudentId) return;
    setSavingSlot('notes');
    try {
      await teacherApi.saveRecitationSlot({
        student_id: selectedStudentId,
        date: today,
        slot: 'notes',
        notes,
      });
      showToast('تم حفظ الملاحظات');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ الملاحظات', 'error');
    } finally {
      setSavingSlot(null);
    }
  };

  const renderNextSlotPicker = (label: string, val: NextSlotRange, setVal: (v: NextSlotRange) => void) => (
    <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1.5">
      <div className="text-[11px] font-bold text-amber-300">{label}</div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <select
          value={val.surah ?? ''}
          onChange={(e) => {
            const num = Number(e.target.value) || null;
            const meta = surahs.find((s) => s.number === num);
            setVal(num ? { surah: num, from: 1, to: Math.min(10, meta?.ayah_count ?? 10) } : EMPTY_NEXT);
          }}
          className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs text-white"
        >
          <option value="">— بدون —</option>
          {surahs.map((s) => (
            <option key={s.number} value={s.number}>
              {s.number}. {s.name_ar}
            </option>
          ))}
        </select>
        <input
          type="number"
          min={1}
          value={val.from ?? ''}
          placeholder="من آية"
          onChange={(e) => setVal({ ...val, from: Number(e.target.value) || 1 })}
          className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs text-white"
        />
        <input
          type="number"
          min={val.from ?? 1}
          value={val.to ?? ''}
          placeholder="إلى آية"
          onChange={(e) => setVal({ ...val, to: Number(e.target.value) || 1 })}
          className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs text-white"
        />
      </div>
    </div>
  );

  return (
    <Card className="p-4 space-y-3 border border-emerald-500/30 bg-[#1A1D24] text-white rounded-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-5 h-5 text-emerald-400" />
          <h2 className="font-extrabold text-sm">السور المقررة والتقييم المباشر للطالب</h2>
        </div>
        <Button type="button" size="sm" variant="secondary" onClick={onClose}>
          <ArrowRight className="w-3.5 h-3.5" />
          رجوع
        </Button>
      </div>

      {loadingInit ? (
        <Skeleton className="h-48 w-full" />
      ) : students.length === 0 ? (
        <div className="text-center py-6 text-sm text-slate-400">لا يوجد طلاب مسجلون حالياً</div>
      ) : (
        <>
          {/* Student selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث عن الطالب بالاسم أو الكود..."
                className="w-full rounded-xl border border-slate-700 bg-slate-900 pr-9 pl-3 py-2 text-xs text-white"
              />
            </div>
            <select
              value={selectedStudentId ?? ''}
              onChange={(e) => setSelectedStudentId(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-white"
            >
              {filteredStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.student_code}) — {s.current_surah_name ?? `سورة ${s.current_surah}`}
                </option>
              ))}
            </select>
          </div>

          {loadingDue ? (
            <Skeleton className="h-40 w-full" />
          ) : selectedStudent && (
            <>
              {/* Assigned Surahs Summary */}
              <div className="rounded-xl bg-emerald-950/50 border border-emerald-800/80 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-300">
                    <BookMarked className="w-4 h-4" />
                    مقرر {selectedStudent.name}
                  </div>
                  <Badge variant="gold">
                    السورة الحالية: {selectedStudent.current_surah_name ?? surahName(selectedStudent.current_surah)}
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="p-2 rounded-lg bg-slate-900/80 border border-emerald-900 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-slate-400">اللوح: </span>
                      <span className="font-extrabold text-white">
                        {surahName(lastRecitation?.next_surah ?? selectedStudent.current_surah)}
                        {lastRecitation?.next_from && lastRecitation?.next_to
                          ? ` (${lastRecitation.next_from} - ${lastRecitation.next_to})`
                          : ''}
                      </span>
                    </div>
                    {onOpenSurahInMushaf && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => onOpenSurahInMushaf(lastRecitation?.next_surah ?? selectedStudent.current_surah)}
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        افتح
                      </Button>
                    )}
                  </div>

                  <div className="p-2 rounded-lg bg-slate-900/80 border border-emerald-900">
                    <span className="font-bold text-slate-400">الماضي القريب: </span>
                    <span className="font-extrabold text-white">
                      {lastRecitation?.next_madi1_surah
                        ? `${surahName(lastRecitation.next_madi1_surah)} (${lastRecitation.next_madi1_from ?? 1} - ${lastRecitation.next_madi1_to ?? ''})`
                        : 'غير محدد'}
                    </span>
                  </div>

                  <div className="p-2 rounded-lg bg-slate-900/80 border border-emerald-900">
                    <span className="font-bold text-slate-400">الماضي البعيد: </span>
                    <span className="font-extrabold text-white">
                      {lastRecitation?.next_madi2_range_label ||
                        (lastRecitation?.next_madi2_surah
                          ? `${surahName(lastRecitation.next_madi2_surah)} (${lastRecitation.next_madi2_from ?? 1} - ${lastRecitation.next_madi2_to ?? ''})`
                          : 'غير محدد')}
                    </span>
                  </div>

                  <div className="p-2 rounded-lg bg-slate-900/80 border border-emerald-900">
                    <span className="font-bold text-slate-400">الماضي البعيد جداً: </span>
                    <span className="font-extrabold text-white">
                      {lastRecitation?.next_madi3_range_label ||
                        (lastRecitation?.next_madi3_surah
                          ? `${surahName(lastRecitation.next_madi3_surah)} (${lastRecitation.next_madi3_from ?? 1} - ${lastRecitation.next_madi3_to ?? ''})`
                          : 'غير محدد')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick Juz & Rub' Selector */}
              {activeTab !== 'history' && (
                <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-amber-300">اختيار بالجزء والربع:</span>
                  <select
                    value={pickedJuz}
                    onChange={(e) => setPickedJuz(Number(e.target.value))}
                    className="rounded-lg bg-slate-800 border border-slate-700 text-white px-2 py-1 text-xs"
                  >
                    {QURAN_JUZ_LIST.map((j) => (
                      <option key={j.number} value={j.number}>
                        {j.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={pickedRub}
                    onChange={(e) => setPickedRub(Number(e.target.value))}
                    className="rounded-lg bg-slate-800 border border-slate-700 text-white px-2 py-1 text-xs"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((r) => (
                      <option key={r} value={r}>
                        الربع {r}
                      </option>
                    ))}
                  </select>
                  <Button type="button" size="sm" variant="gold" onClick={applyJuzRubToActiveTab}>
                    تطبيق
                  </Button>
                </div>
              )}

              {/* Evaluation Tabs */}
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'lawh', label: 'تقييم اللوح', done: savedSlots.lawh },
                    { id: 'madi1', label: 'الماضي القريب', done: savedSlots.madi1 },
                    { id: 'madi2', label: 'الماضي البعيد', done: savedSlots.madi2 },
                    { id: 'madi3', label: 'بعيد جداً', done: savedSlots.madi3 },
                    { id: 'next', label: 'اللي هياخده جديد', done: savedSlots.next },
                    { id: 'history', label: 'السجل', done: false },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                      activeTab === tab.id
                        ? 'bg-[#065F46] text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {tab.id === 'history' && <History className="w-3.5 h-3.5" />}
                    {tab.done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />}
                    {tab.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowExamModal(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 cursor-pointer transition"
                >
                  <Award className="w-3.5 h-3.5" />
                  اختبار سورة
                </button>
              </div>

              {activeTab === 'lawh' && (
                <SurahAyahSelector
                  title="تقييم اللوح (الجديد)"
                  surahs={surahs}
                  value={lawh}
                  onChange={setLawh}
                  enableFlexibleModes
                  gradingRules={gradingRules}
                  savingSlot={savingSlot === 'lawh'}
                  isSaved={Boolean(savedSlots.lawh)}
                  onSaveSlot={(errors) => void handleSaveSlot('lawh', lawh, errors)}
                />
              )}

              {activeTab === 'madi1' && (
                <SurahAyahSelector
                  title="تقييم الماضي القريب"
                  surahs={surahs}
                  value={madi1}
                  onChange={setMadi1}
                  accent="gold"
                  enableFlexibleModes
                  gradingRules={gradingRules}
                  savingSlot={savingSlot === 'madi1'}
                  isSaved={Boolean(savedSlots.madi1)}
                  onSaveSlot={(errors) => void handleSaveSlot('madi1', madi1, errors)}
                />
              )}

              {activeTab === 'madi2' && (
                <SurahAyahSelector
                  title="تقييم الماضي البعيد"
                  surahs={surahs}
                  value={madi2}
                  onChange={setMadi2}
                  accent="gold"
                  enableFlexibleModes
                  gradingRules={gradingRules}
                  savingSlot={savingSlot === 'madi2'}
                  isSaved={Boolean(savedSlots.madi2)}
                  onSaveSlot={(errors) => void handleSaveSlot('madi2', madi2, errors)}
                />
              )}

              {activeTab === 'madi3' && (
                <SurahAyahSelector
                  title="تقييم الماضي البعيد جداً"
                  surahs={surahs}
                  value={madi3}
                  onChange={setMadi3}
                  accent="gold"
                  enableFlexibleModes
                  gradingRules={gradingRules}
                  savingSlot={savingSlot === 'madi3'}
                  isSaved={Boolean(savedSlots.madi3)}
                  onSaveSlot={(errors) => void handleSaveSlot('madi3', madi3, errors)}
                />
              )}

              {activeTab === 'next' && (
                <div className="p-3 rounded-xl border border-sky-800 bg-sky-950/40 space-y-2.5">
                  <div className="text-xs font-extrabold text-sky-200">
                    الواجب القادم المتتابع (اللوح + الماضي القريب والبعيد)
                  </div>
                  {renderNextSlotPicker(
                    'اللوح الجديد',
                    { surah: nextSurah, from: nextFrom, to: nextTo },
                    (v) => {
                      setNextSurah(v.surah);
                      setNextFrom(v.from);
                      setNextTo(v.to);
                    }
                  )}
                  {renderNextSlotPicker('الماضي القريب القادم', nextMadi1, setNextMadi1)}
                  {renderNextSlotPicker('الماضي البعيد القادم', nextMadi2, setNextMadi2)}
                  {renderNextSlotPicker('الماضي البعيد جداً (اختياري)', nextMadi3, setNextMadi3)}
                  <Button
                    type="button"
                    size="sm"
                    disabled={savingSlot === 'next'}
                    onClick={() => void handleSaveNext()}
                  >
                    {savingSlot === 'next' ? 'جاري الحفظ...' : 'حفظ الواجب القادم كاملاً'}
                  </Button>
                </div>
              )}

              {activeTab === 'history' && (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {recentRecitations.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-400">لا توجد تقييمات مسجلة لهذا الطالب بعد</div>
                  ) : (
                    recentRecitations.map((r) => (
                      <div
                        key={r.id}
                        className="p-2.5 rounded-xl border border-slate-800 bg-slate-900/70 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-white">
                            {r.lawh_surah_name ?? surahName(r.lawh_surah)} ({r.lawh_from} - {r.lawh_to})
                          </span>
                          <Badge variant={r.lawh_grade === 'امتياز' ? 'emerald' : 'gold'}>
                            {r.lawh_grade}
                          </Badge>
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center justify-between">
                          <span>التاريخ: {r.date}</span>
                          {r.teacher_name && <span>المعلم: {r.teacher_name}</span>}
                        </div>
                        {r.notes && <div className="text-[11px] text-slate-300">ملاحظة: {r.notes}</div>}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Notes */}
              <div className="flex items-end gap-2 pt-1">
                <div className="flex-1">
                  <Input
                    label="ملاحظات المعلم على الطالب"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="اكتب ملاحظة سريعة للتسميع أو التجويد..."
                  />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={savingSlot === 'notes'}
                  onClick={() => void handleSaveNotes()}
                >
                  {savingSlot === 'notes' ? 'جاري الحفظ...' : 'حفظ الملاحظة'}
                </Button>
              </div>
            </>
          )}
        </>
      )}

      {showExamModal && selectedStudent && (
        <SurahExamModal
          studentId={selectedStudent.id}
          studentName={selectedStudent.name}
          surahNumber={lawh.surah ?? selectedStudent.current_surah}
          surahName={surahName(lawh.surah ?? selectedStudent.current_surah) ?? ''}
          onClose={() => setShowExamModal(false)}
          onSaved={() => setShowExamModal(false)}
        />
      )}
    </Card>
  );
}
