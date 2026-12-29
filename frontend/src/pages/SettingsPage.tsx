import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Globe, Lock, Moon, Settings as SettingsIcon, Sun, UserCircle2 } from 'lucide-react';
import { Button, Card, Input } from '../components/ui';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { portalApi } from '../services/portal.api';

export function SettingsPage() {
  const { theme, lang, toggleTheme, toggleLang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      await portalApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setMessage(isAr ? 'تم تحديث كلمة المرور بنجاح' : 'Password updated successfully');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر تحديث كلمة المرور' : 'Failed to update password');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <SettingsIcon className="w-6 h-6 text-[#065F46] dark:text-amber-400" />
            <span>{isAr ? 'الإعدادات' : 'Settings'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {isAr
              ? 'تخصيص اللغة والمظهر والأمان وإعدادات الحساب'
              : 'Customize language, theme appearance, and account security'}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card className="p-5 flex items-center justify-between gap-3">
            <div>
              <div className="font-extrabold text-sm text-slate-900 dark:text-white">
                {isAr ? 'لغة المنصة' : 'Platform Language'}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {isAr ? 'العربية (RTL) أو الإنجليزية' : 'Arabic (RTL) or English'}
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={toggleLang}>
              <Globe className="w-4 h-4" />
              <span>{lang === 'ar' ? 'English' : 'العربية'}</span>
            </Button>
          </Card>

          <Card className="p-5 flex items-center justify-between gap-3">
            <div>
              <div className="font-extrabold text-sm text-slate-900 dark:text-white">
                {isAr ? 'المظهر' : 'Appearance'}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {theme === 'dark'
                  ? isAr
                    ? 'الوضع الليلي المضيء'
                    : 'Glowing Dark Mode'
                  : isAr
                  ? 'الوضع النهاري'
                  : 'Light Mode'}
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={toggleTheme}>
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              <span>{theme === 'dark' ? (isAr ? 'نهاري' : 'Light') : isAr ? 'ليلي' : 'Dark'}</span>
            </Button>
          </Card>
        </div>

        <Card className="p-5 flex items-center justify-between gap-3">
          <div>
            <div className="font-extrabold text-sm text-slate-900 dark:text-white">
              {isAr ? 'البيانات الشخصية والمنطقة الزمنية' : 'Personal Info & Timezone'}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {isAr
                ? 'تعديل رقم الهاتف والدولة والمنطقة الزمنية الخاصة بك'
                : 'Update your phone, country, and timezone'}
            </div>
          </div>
          <Link to="/profile">
            <Button variant="secondary" size="sm">
              <UserCircle2 className="w-4 h-4" />
              <span>{isAr ? 'ملفي الشخصي' : 'My Profile'}</span>
            </Button>
          </Link>
        </Card>

        <Card className="p-6 space-y-4">
          <div className="flex items-center gap-2 font-extrabold text-base text-slate-900 dark:text-white">
            <Lock className="w-5 h-5 text-[#065F46] dark:text-amber-400" />
            <span>{isAr ? 'تغيير كلمة المرور' : 'Change Password'}</span>
          </div>
          <form onSubmit={handlePasswordChange} className="space-y-3">
            <Input
              label={isAr ? 'كلمة المرور الحالية' : 'Current Password'}
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <Input
              label={isAr ? 'كلمة المرور الجديدة (6 أحرف على الأقل)' : 'New Password (min 6 chars)'}
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={6}
            />
            {error && <p className="text-xs font-bold text-rose-600">{error}</p>}
            {message && (
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>{message}</span>
              </div>
            )}
            <Button type="submit" disabled={saving}>
              {saving ? (isAr ? 'جاري التحديث...' : 'Updating...') : isAr ? 'حفظ كلمة المرور' : 'Update Password'}
            </Button>
          </form>
        </Card>
      </div>
    </DashboardLayout>
  );
}
