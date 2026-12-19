import { useEffect, useState } from 'react';
import { Calendar } from 'lucide-react';
import { Badge, Button, Card, Input, Skeleton } from '../../components/ui';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { studentApi } from '../../services/student.api';
import type { DailyRecitation } from '../../types';

export function StudentSchedulePage() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const [dateFilter, setDateFilter] = useState('');
  const [recitations, setRecitations] = useState<DailyRecitation[]>([]);
  const [loading, setLoading] = useState(true);

  const load = (date?: string) => {
    setLoading(true);
    studentApi
      .getRecitations(date || undefined)
      .then((res) => setRecitations(res.recitations))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <DashboardLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {isAr ? 'الجدول وسجل التسميع اليومي' : 'Schedule & Daily Recitation Log'}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {isAr ? 'استعرض تقييمات اللوح والماضي حسب التاريخ' : 'Browse your Lawh and revision grades by date'}
            </p>
          </div>
          <div className="flex items-end gap-2">
            <Input
              label={isAr ? 'تصفية بالتاريخ' : 'Filter by Date'}
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                load(e.target.value);
              }}
            />
            {dateFilter && (
              <Button
                variant="secondary"
                onClick={() => {
                  setDateFilter('');
                  load('');
                }}
              >
                {isAr ? 'عرض الكل' : 'Show All'}
              </Button>
            )}
          </div>
        </div>

        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : recitations.length === 0 ? (
          <Card className="p-10 text-center text-slate-500">
            {isAr ? 'لا توجد سجلات تسميع لهذا التاريخ' : 'No recitation records for this date'}
          </Card>
        ) : (
          <div className="space-y-3">
            {recitations.map((r) => (
              <Card key={r.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Calendar className="w-4 h-4 text-[#065F46]" />
                    <span>{r.date}</span>
                    {r.teacher_name && (
                      <span className="text-xs font-normal text-slate-500">• {r.teacher_name}</span>
                    )}
                  </div>
                  <Badge variant={r.lawh_grade === 'ضعيف (إعادة)' ? 'red' : 'emerald'}>{r.lawh_grade}</Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-3">
                    <span className="font-bold text-emerald-900">اللوح: </span>
                    {r.lawh_surah_name} ({r.lawh_from} - {r.lawh_to})
                  </div>
                  {r.madi1_surah && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                      <span className="font-bold">ماضي 1: </span>
                      {r.madi1_surah_name} ({r.madi1_from} - {r.madi1_to}) • {r.madi1_grade}
                    </div>
                  )}
                  {r.madi2_surah && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                      <span className="font-bold">ماضي 2: </span>
                      {r.madi2_surah_name} ({r.madi2_from} - {r.madi2_to}) • {r.madi2_grade}
                    </div>
                  )}
                  {r.madi3_surah && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                      <span className="font-bold">ماضي 3: </span>
                      {r.madi3_surah_name} ({r.madi3_from} - {r.madi3_to}) • {r.madi3_grade}
                    </div>
                  )}
                </div>
                {r.next_assignment && (
                  <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-lg px-3 py-2 border border-emerald-200 dark:border-emerald-800">
                    الجديد المطلوب: {r.next_assignment}
                  </p>
                )}
                {r.notes && <p className="text-xs text-slate-600 dark:text-slate-300">ملاحظة: {r.notes}</p>}
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
