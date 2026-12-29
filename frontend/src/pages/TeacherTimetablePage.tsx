import { useEffect, useState } from 'react';
import { Clock, Plus, Trash2 } from 'lucide-react';
import { Badge, Button, Card, Input, Select } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { portalApi, type TimetableSlot } from '../services/portal.api';

const DAYS = [
  { ar: 'السبت', en: 'Saturday' },
  { ar: 'الأحد', en: 'Sunday' },
  { ar: 'الإثنين', en: 'Monday' },
  { ar: 'الثلاثاء', en: 'Tuesday' },
  { ar: 'الأربعاء', en: 'Wednesday' },
  { ar: 'الخميس', en: 'Thursday' },
  { ar: 'الجمعة', en: 'Friday' },
];

export function TeacherTimetablePage() {
  const { user } = useAuth();
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [slots, setSlots] = useState<TimetableSlot[]>([]);
  const [day, setDay] = useState('Saturday');
  const [fromTime, setFromTime] = useState('16:00');
  const [toTime, setToTime] = useState('20:00');
  const [saving, setSaving] = useState(false);

  const loadSlots = () => {
    portalApi.getTimetable().then((res) => setSlots(res.slots));
  };

  useEffect(() => {
    loadSlots();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await portalApi.addTimetableSlot({
        day_of_week: day,
        from_time: fromTime,
        to_time: toTime,
        branch: user?.branch || 'المنشأة الجديدة',
      });
      loadSlots();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    await portalApi.deleteTimetableSlot(id);
    loadSlots();
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-6 h-6 text-[#065F46] dark:text-emerald-400" />
            <span>{isAr ? 'جدول الأوقات المتاحة' : 'Teacher Availability Time Table'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAr
              ? 'حدد أيام وساعات التفرغ الأسبوعية لتنسيق الحصص الأونلاين والحضورية'
              : 'Set your weekly available time slots for scheduling classes'}
          </p>
        </div>

        <Card className="p-5">
          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <Select
              label={isAr ? 'اليوم' : 'Day'}
              value={day}
              onChange={(e) => setDay(e.target.value)}
            >
              {DAYS.map((d) => (
                <option key={d.en} value={d.en}>
                  {isAr ? d.ar : d.en}
                </option>
              ))}
            </Select>
            <Input
              label={isAr ? 'من الساعة' : 'From'}
              type="time"
              value={fromTime}
              onChange={(e) => setFromTime(e.target.value)}
              required
            />
            <Input
              label={isAr ? 'إلى الساعة' : 'To'}
              type="time"
              value={toTime}
              onChange={(e) => setToTime(e.target.value)}
              required
            />
            <Button type="submit" disabled={saving}>
              <Plus className="w-4 h-4" />
              <span>{saving ? (isAr ? 'جاري الإضافة...' : 'Adding...') : isAr ? 'إضافة فترة' : 'Add Slot'}</span>
            </Button>
          </form>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {DAYS.map((d) => {
            const daySlots = slots.filter((s) => s.day_of_week === d.en);
            return (
              <Card key={d.en} className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-slate-900 dark:text-white">
                    {isAr ? d.ar : d.en}
                  </h3>
                  <Badge variant={daySlots.length > 0 ? 'emerald' : 'slate'}>
                    {daySlots.length}
                  </Badge>
                </div>
                {daySlots.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    {isAr ? 'غير محدد مواعيد لهذا اليوم' : 'No slots set'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {daySlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-800 dark:text-slate-100">
                            {slot.from_time} — {slot.to_time}
                          </div>
                          <div className="text-[11px] text-slate-500">{slot.branch}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDelete(slot.id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    </DashboardLayout>
  );
}
