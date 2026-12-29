import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Edit3, FileText } from 'lucide-react';
import { Badge, Button, Card, Select } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { portalApi } from '../services/portal.api';

interface ClassReportItem {
  id: number;
  student_id: number;
  recitation_date: string;
  section_type: string;
  from_surah: number;
  from_ayah: number;
  to_surah: number;
  to_ayah: number;
  grade: string;
  notes: string | null;
  errors_hifz: number;
  errors_tashkeel: number;
  errors_tajweed: number;
  student_name: string;
  student_code: string;
  from_surah_name: string | null;
  to_surah_name: string | null;
}

export function ClassReportsPage() {
  const { user } = useAuth();
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [reports, setReports] = useState<ClassReportItem[]>([]);
  const [selectedStudent, setSelectedStudent] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadReports = (studentId?: number) => {
    portalApi.getClassReports(studentId).then((res) => {
      setReports(res.reports);
      if (res.reports.length > 0 && expandedId === null) {
        setExpandedId(res.reports[0]!.id);
      }
    });
  };

  useEffect(() => {
    loadReports(selectedStudent ? Number(selectedStudent) : undefined);
  }, [selectedStudent]);

  const uniqueStudents = Array.from(
    new Map(reports.map((r) => [r.student_id, r.student_name])).entries()
  );

  const handleSaveNotes = async (id: number) => {
    setSaving(true);
    try {
      await portalApi.updateClassReport(id, { notes: editNotes });
      setEditingId(null);
      loadReports(selectedStudent ? Number(selectedStudent) : undefined);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-6 h-6 text-[#065F46] dark:text-amber-400" />
              <span>{isAr ? 'تقارير الحصص' : 'Class Reports'}</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {isAr
                ? 'ملخص كل حصة تسميع وتقييمها وملاحظات المعلم وتوصياته'
                : 'Lesson summaries, evaluations, and teacher notes & recommendations'}
            </p>
          </div>

          {user?.role !== 'student' && (
            <div className="w-full sm:w-64">
              <Select
                label={isAr ? 'تصفية حسب الطالب' : 'Filter by Student'}
                value={selectedStudent}
                onChange={(e) => setSelectedStudent(e.target.value)}
              >
                <option value="">{isAr ? 'جميع الطلاب' : 'All Students'}</option>
                {uniqueStudents.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>

        <div className="space-y-3">
          {reports.length === 0 ? (
            <Card className="p-8 text-center text-sm text-slate-500">
              {isAr ? 'لا توجد تقارير حصص مسجلة بعد.' : 'No class reports recorded yet.'}
            </Card>
          ) : (
            reports.map((r) => {
              const isOpen = expandedId === r.id;
              return (
                <Card key={r.id} className="overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : r.id)}
                    className="w-full p-4 flex items-center justify-between gap-3 text-start hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#065F46]/10 text-[#065F46] dark:bg-amber-400/15 dark:text-amber-300 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
                          {r.student_name} — {r.from_surah_name || r.from_surah} ({r.from_ayah} - {r.to_ayah})
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500">
                          <Badge variant="emerald">{r.grade}</Badge>
                          <span>{r.recitation_date}</span>
                          <span>• {r.section_type}</span>
                        </div>
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3 text-sm">
                      <div>
                        <div className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                          {isAr ? 'ملخص الحصة' : 'Lesson Summary'}
                        </div>
                        <p className="text-slate-600 dark:text-slate-300 mt-1 text-xs sm:text-sm">
                          {isAr
                            ? `تم تسميع من ${r.from_surah_name || r.from_surah} آية ${r.from_ayah} إلى ${
                                r.to_surah_name || r.to_surah
                              } آية ${r.to_ayah} — أخطاء الحفظ: ${r.errors_hifz}، التشكيل: ${r.errors_tashkeel}، التجويد: ${r.errors_tajweed}.`
                            : `Recited from ${r.from_surah_name || r.from_surah} (${r.from_ayah}) to ${
                                r.to_surah_name || r.to_surah
                              } (${r.to_ayah}) — Hifz errors: ${r.errors_hifz}, Tashkeel: ${r.errors_tashkeel}, Tajweed: ${r.errors_tajweed}.`}
                        </p>
                      </div>

                      <div>
                        <div className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                          {isAr ? 'الملاحظات والتوصيات' : 'Notes & Recommendations'}
                        </div>
                        {editingId === r.id ? (
                          <div className="mt-2 space-y-2">
                            <textarea
                              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-xs sm:text-sm"
                              rows={3}
                              value={editNotes}
                              onChange={(e) => setEditNotes(e.target.value)}
                            />
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                disabled={saving}
                                onClick={() => handleSaveNotes(r.id)}
                              >
                                {saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ' : 'Save'}
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setEditingId(null)}
                              >
                                {isAr ? 'إلغاء' : 'Cancel'}
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-1 space-y-2">
                            <p className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm">
                              {r.notes || (isAr ? 'لا توجد ملاحظات إضافية.' : 'No additional notes.')}
                            </p>
                            {(user?.role === 'teacher' || user?.role === 'admin') && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => {
                                  setEditingId(r.id);
                                  setEditNotes(r.notes || '');
                                }}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>{isAr ? 'تعديل' : 'EDIT'}</span>
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
