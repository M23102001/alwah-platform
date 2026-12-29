import { useEffect, useState } from 'react';
import { CheckCircle2, Globe, UserCircle2 } from 'lucide-react';
import { Button, Card, Input, Select } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { useToast } from '../hooks/useToast';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { portalApi } from '../services/portal.api';

const TIMEZONES = [
  'Africa/Cairo',
  'Asia/Riyadh',
  'Asia/Dubai',
  'Asia/Kuwait',
  'Asia/Qatar',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Singapore',
  'Asia/Kuala_Lumpur',
  'America/New_York',
  'America/Chicago',
  'Australia/Sydney',
];

export function ProfilePage() {
  const { refreshUser } = useAuth();
  const { lang } = useThemeAndLang();
  const { showToast } = useToast();
  const isAr = lang === 'ar';

  const [completion, setCompletion] = useState(0);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('');
  const [timezone, setTimezone] = useState('Africa/Cairo');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  const loadProfile = () => {
    portalApi.getProfile().then((res) => {
      setCompletion(res.completion_percent);
      setName(res.profile.name || '');
      setPhone(res.profile.phone || '');
      setEmail(res.profile.email || '');
      setCountry(res.profile.country || '');
      setTimezone(res.profile.timezone || 'Africa/Cairo');
      setDob(res.profile.date_of_birth || '');
      setGender(res.profile.gender || '');
    });
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(false);
    try {
      await portalApi.updateProfile({
        name,
        phone,
        email,
        country,
        timezone,
        date_of_birth: dob,
        gender,
      });
      await refreshUser();
      loadProfile();
      setSavedMsg(true);
      showToast(isAr ? 'تم حفظ بيانات الملف الشخصي بنجاح' : 'Profile saved successfully');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : isAr ? 'تعذر حفظ البيانات' : 'Failed to save profile',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <UserCircle2 className="w-6 h-6 text-[#065F46] dark:text-emerald-400" />
            <span>{isAr ? 'ملفي الشخصي' : 'My Profile'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAr
              ? 'حدّث بياناتك والمنطقة الزمنية لضبط مواعيد الحصص بدقة'
              : 'Keep your profile and timezone up to date for accurate class scheduling'}
          </p>
        </div>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between text-sm font-bold">
            <span>{isAr ? 'اكتمال الملف الشخصي' : 'Profile Completion'}</span>
            <span className="text-[#065F46] dark:text-emerald-400">{completion}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#065F46] to-amber-400 transition-all duration-500"
              style={{ width: `${completion}%` }}
            />
          </div>
        </Card>

        <Card className="p-6">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={isAr ? 'الاسم الكامل' : 'Full Name'}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Input
                label={isAr ? 'رقم الهاتف' : 'Phone Number'}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <Input
                label={isAr ? 'البريد الإلكتروني' : 'Email'}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Input
                label={isAr ? 'الدولة' : 'Country'}
                value={country}
                onChange={(e) => setCountry(e.target.value)}
              />
              <Input
                label={isAr ? 'تاريخ الميلاد' : 'Date of Birth'}
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
              />
              <Select
                label={isAr ? 'النوع' : 'Gender'}
                value={gender}
                onChange={(e) => setGender(e.target.value)}
              >
                <option value="">{isAr ? 'اختر...' : 'Select...'}</option>
                <option value="male">{isAr ? 'ذكر' : 'Male'}</option>
                <option value="female">{isAr ? 'أنثى' : 'Female'}</option>
              </Select>
            </div>

            <div className="pt-2">
              <Select
                label={isAr ? 'المنطقة الزمنية (Timezone)' : 'Timezone'}
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </Select>
              <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  {isAr
                    ? 'تُستخدم لحساب فرق التوقيت مع الطلاب الأونلاين حول العالم'
                    : 'Used to show accurate timezone differences with online students'}
                </span>
              </p>
            </div>

            {savedMsg && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 p-3 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{isAr ? 'تم حفظ بيانات الملف الشخصي بنجاح' : 'Profile saved successfully'}</span>
              </div>
            )}

            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                {saving ? (isAr ? 'جاري الحفظ...' : 'Saving...') : isAr ? 'حفظ التعديلات' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </DashboardLayout>
  );
}
