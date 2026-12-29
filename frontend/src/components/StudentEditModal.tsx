import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { Button, Card, Input, Select } from './ui';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { quranApi } from '../services/quran.api';
import type { SurahMeta } from '../types';

export interface EditableStudentData {
  name: string;
  phone: string;
  parent_phone: string;
  family_code?: string;
  class_id: number | null;
  current_surah: number;
  attendance_mode: 'online' | 'offline';
  branch?: 'المنشأة الجديدة' | 'تاج العجم';
  fee_type: 'paid' | 'exempt';
  monthly_fee: number;
  age: number | null;
  education_stage: string;
  education_type: 'azhar' | 'general' | '';
  country: string;
  governorate: string;
  village: string;
  password?: string;
}

export function StudentEditModal({
  title,
  initial,
  classes,
  showPassword = false,
  onSave,
  onClose,
}: {
  title: string;
  initial: EditableStudentData;
  classes: Array<{ id: number; name: string }>;
  showPassword?: boolean;
  onSave: (data: EditableStudentData) => Promise<void>;
  onClose: () => void;
}) {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [form, setForm] = useState<EditableStudentData>(initial);
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(initial);
  }, [initial]);

  useEffect(() => {
    quranApi
      .listSurahs()
      .then((res) => setSurahs(res.surahs))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <Card className="w-full max-w-2xl p-6 space-y-4 my-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label={isAr ? 'الاسم الكامل' : 'Full Name'}
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              required
            />
            <Input
              label={isAr ? 'رقم الهاتف' : 'Phone'}
              dir="ltr"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            />
            <Input
              label={isAr ? 'الكود الموحد للأشقاء / العائلة (اختياري)' : 'Family Unified Code (Optional)'}
              dir="ltr"
              placeholder="مثال: FAM-101"
              value={form.family_code ?? ''}
              onChange={(e) => setForm((f) => ({ ...f, family_code: e.target.value }))}
            />
            <Select
              label={isAr ? 'الفرع' : 'Branch'}
              value={form.branch ?? 'المنشأة الجديدة'}
              onChange={(e) => setForm((f) => ({ ...f, branch: e.target.value as 'المنشأة الجديدة' | 'تاج العجم' }))}
            >
              <option value="المنشأة الجديدة">فرع المنشأة الجديدة</option>
              <option value="تاج العجم">فرع تاج العجم</option>
            </Select>
            <Input
              label={isAr ? 'هاتف ولي الأمر' : 'Parent Phone'}
              dir="ltr"
              value={form.parent_phone}
              onChange={(e) => setForm((f) => ({ ...f, parent_phone: e.target.value }))}
            />
            <Select
              label={isAr ? 'الحلقة / الفصل' : 'Class'}
              value={form.class_id ?? ''}
              onChange={(e) =>
                setForm((f) => ({ ...f, class_id: e.target.value ? Number(e.target.value) : null }))
              }
            >
              <option value="">{isAr ? 'عام (بدون حلقة)' : 'General (No Class)'}</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>

            <Select
              label={isAr ? 'السورة الحالية' : 'Current Surah'}
              value={form.current_surah}
              onChange={(e) => setForm((f) => ({ ...f, current_surah: Number(e.target.value) }))}
            >
              {surahs.length === 0 ? (
                <option value={form.current_surah}>{form.current_surah}</option>
              ) : (
                surahs.map((s) => (
                  <option key={s.number} value={s.number}>
                    {s.number}. {s.name_ar}
                  </option>
                ))
              )}
            </Select>

            <Select
              label={isAr ? 'نظام الحضور' : 'Attendance Mode'}
              value={form.attendance_mode}
              onChange={(e) => {
                const mode = e.target.value as 'online' | 'offline';
                setForm((f) => ({
                  ...f,
                  attendance_mode: mode,
                  monthly_fee: f.fee_type === 'exempt' ? 0 : mode === 'online' ? 200 : 50,
                }));
              }}
            >
              <option value="offline">{isAr ? 'أوفلاين (بالمقر)' : 'Offline (In-Center)'}</option>
              <option value="online">{isAr ? 'أونلاين' : 'Online'}</option>
            </Select>

            <Select
              label={isAr ? 'حالة الرسوم (معفي أم مدفوع)' : 'Fee Status'}
              value={form.fee_type}
              onChange={(e) => {
                const ft = e.target.value as 'paid' | 'exempt';
                setForm((f) => ({
                  ...f,
                  fee_type: ft,
                  monthly_fee: ft === 'exempt' ? 0 : f.attendance_mode === 'online' ? 200 : 50,
                }));
              }}
            >
              <option value="paid">{isAr ? 'مدفوع' : 'Paid'}</option>
              <option value="exempt">{isAr ? 'معفي من الرسوم' : 'Exempt'}</option>
            </Select>

            <Input
              label={isAr ? 'الرسوم الشهرية (ج.م)' : 'Monthly Fee'}
              type="number"
              min={0}
              disabled={form.fee_type === 'exempt'}
              value={form.fee_type === 'exempt' ? 0 : form.monthly_fee}
              onChange={(e) => setForm((f) => ({ ...f, monthly_fee: Number(e.target.value) || 0 }))}
            />

            <Input
              label={isAr ? 'السن' : 'Age'}
              type="number"
              min={3}
              max={100}
              value={form.age ?? ''}
              onChange={(e) =>
                setForm((f) => ({ ...f, age: e.target.value ? Number(e.target.value) : null }))
              }
            />

            <Select
              label={isAr ? 'نوع التعليم' : 'Education Type'}
              value={form.education_type}
              onChange={(e) =>
                setForm((f) => ({ ...f, education_type: e.target.value as 'azhar' | 'general' | '' }))
              }
            >
              <option value="">—</option>
              <option value="azhar">{isAr ? 'أزهر' : 'Al-Azhar'}</option>
              <option value="general">{isAr ? 'عام' : 'General'}</option>
            </Select>

            <Input
              label={isAr ? 'المرحلة الدراسية' : 'Education Stage'}
              value={form.education_stage}
              onChange={(e) => setForm((f) => ({ ...f, education_stage: e.target.value }))}
            />

            <Input
              label={isAr ? 'الدولة' : 'Country'}
              value={form.country}
              onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))}
            />

            <Input
              label={isAr ? 'المحافظة' : 'Governorate'}
              value={form.governorate}
              onChange={(e) => setForm((f) => ({ ...f, governorate: e.target.value }))}
            />

            <Input
              label={isAr ? 'القرية / المدينة' : 'Village / City'}
              value={form.village}
              onChange={(e) => setForm((f) => ({ ...f, village: e.target.value }))}
            />

            {showPassword && (
              <Input
                label={isAr ? 'كلمة مرور جديدة (اختياري)' : 'New Password (optional)'}
                type="password"
                dir="ltr"
                placeholder="••••••"
                value={form.password ?? ''}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              />
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>
              {isAr ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ التعديلات' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
