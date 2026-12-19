import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Globe, Lock, Moon, Phone, Sun, User } from 'lucide-react';
import { AlwahLogo } from '../components/AlwahLogo';
import { Button, Card, Input, Select } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { useToast } from '../hooks/useToast';
import { authApi } from '../services/auth.api';
import { quranApi } from '../services/quran.api';
import type { SurahMeta } from '../types';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: {
            client_id: string;
            callback: (res: { credential: string }) => void;
          }) => void;
          renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export function LoginPage() {
  const { login, register, loginWithGoogle } = useAuth();
  const { showToast } = useToast();
  const { theme, lang, toggleTheme, toggleLang, dict } = useThemeAndLang();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [attendanceMode, setAttendanceMode] = useState<'offline' | 'online'>('offline');
  const [age, setAge] = useState('');
  const [educationStage, setEducationStage] = useState('ابتدائي');
  const [educationType, setEducationType] = useState<'azhar' | 'general'>('azhar');
  const [country, setCountry] = useState('مصر');
  const [governorate, setGovernorate] = useState('');
  const [village, setVillage] = useState('');
  const [currentSurah, setCurrentSurah] = useState<number>(114);
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const googleBtnRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    authApi
      .getProviders()
      .then((res) => {
        if (res.google_enabled && res.google_client_id) {
          setGoogleClientId(res.google_client_id);
        }
      })
      .catch(() => {});
    quranApi
      .listSurahs()
      .then((res) => setSurahs(res.surahs))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current) return;

    const initGoogle = () => {
      if (!window.google || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          try {
            const user = await loginWithGoogle(response.credential);
            showToast(lang === 'ar' ? `مرحباً بك، ${user.name}` : `Welcome, ${user.name}`);
            const target =
              user.role === 'admin' ? '/admin' : user.role === 'teacher' ? '/teacher' : '/student';
            navigate(target, { replace: true });
          } catch (err) {
            showToast(err instanceof Error ? err.message : 'Google sign-in failed', 'error');
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: theme === 'dark' ? 'filled_black' : 'outline',
        size: 'large',
        width: '100%',
        text: 'continue_with',
      });
    };

    if (window.google) {
      initGoogle();
    } else {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = initGoogle;
      document.body.appendChild(script);
    }
  }, [googleClientId, theme, lang, loginWithGoogle, navigate, showToast]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user =
        mode === 'login'
          ? await login(phone.trim(), password)
          : await register({
              name: name.trim(),
              phone: phone.trim(),
              parent_phone: parentPhone.trim() || undefined,
              attendance_mode: attendanceMode,
              age: age ? Number(age) : undefined,
              education_stage: educationStage.trim() || undefined,
              education_type: educationType,
              country: country.trim() || 'مصر',
              governorate: governorate.trim() || undefined,
              village: village.trim() || undefined,
              current_surah: currentSurah,
              password,
            });
      showToast(lang === 'ar' ? `مرحباً بك، ${user.name}` : `Welcome, ${user.name}`);
      if (mode === 'register' && currentSurah < 114) {
        navigate('/student?placement=1', { replace: true });
      } else {
        const target =
          user.role === 'admin' ? '/admin' : user.role === 'teacher' ? '/teacher' : '/student';
        navigate(target, { replace: true });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Authentication failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#F8FAFC] dark:bg-transparent transition-colors">
      <div className="hidden lg:flex islamic-pattern-bg text-white flex-col justify-between p-12">
        <div className="flex items-center gap-3 relative z-10">
          <AlwahLogo size={48} />
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">{dict.brand}</h1>
            <p className="text-sm text-emerald-100">{dict.subtitle}</p>
          </div>
        </div>

        <div className="space-y-4 max-w-md relative z-10">
          <p className="text-3xl font-extrabold leading-relaxed">
            «خَيْرُكُمْ مَنْ تَعَلَّمَ القُرْآنَ وَعَلَّمَهُ»
          </p>
          <p className="text-emerald-100/90 text-sm leading-7">
            {lang === 'ar'
              ? 'نظام متكامل لمتابعة اللوح اليومي والمراجعة، اختبارات السور الذكية، المساعد الذكي بالذكاء الاصطناعي، والحلقات المباشرة.'
              : 'An integrated Quran memorization platform with daily tracking, smart Surah exams, AI understanding assistant, and live sessions.'}
          </p>
          <div className="rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15 p-4 text-xs space-y-2 text-emerald-50">
            <div className="font-bold text-amber-300 text-sm">
              {lang === 'ar' ? 'مواعيد العمل والرسوم:' : 'Working Hours & Pricing:'}
            </div>
            <div>
              {lang === 'ar'
                ? '• الحضور بالمقر (أوفلاين): كل يوم ما عدا الخميس والجمعة (10 ص – 4 م) — 50 ج.م شهرياً'
                : '• In-Center (Offline): Daily except Thu & Fri (10 AM – 4 PM) — 50 EGP/month'}
            </div>
            <div>
              {lang === 'ar'
                ? '• الأونلاين: 3 أيام في الأسبوع بالتنسيق بين المعلم والطالب — 200 ج.م شهرياً'
                : '• Online: 3 days a week coordinated between teacher & student — 200 EGP/month'}
            </div>
          </div>
        </div>

        <div className="text-xs text-emerald-200/80">
          © {new Date().getFullYear()} {dict.brand}
        </div>
      </div>

      <div className="flex flex-col items-center justify-center p-6 sm:p-10 relative">
        <div className="absolute top-5 end-5 flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700 transition"
            title={theme === 'dark' ? dict.lightMode : dict.darkMode}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700 transition"
          >
            <Globe className="w-4 h-4 text-[#065F46] dark:text-emerald-400" />
            <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
          </button>
        </div>

        <Card className="w-full max-w-md p-8 space-y-5 mt-8">
          <div className="text-center space-y-1.5">
            <div className="flex flex-col items-center gap-1.5 lg:hidden">
              <AlwahLogo size={52} />
              <div className="font-extrabold text-xl text-[#065F46] dark:text-emerald-400">
                {dict.brand}
              </div>
              <div className="text-xs font-semibold text-[#D97706]">{dict.subtitle}</div>
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {mode === 'login' ? dict.loginTitle : dict.registerTitle}
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {mode === 'login' ? dict.loginSub : dict.registerSub}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div className="relative">
                <Input
                  label={dict.fullName}
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="ps-10"
                />
                <User className="w-4 h-4 text-slate-400 absolute start-3.5 top-10" />
              </div>
            )}

            <div className="relative">
              <Input
                label={mode === 'login' ? dict.phone : lang === 'ar' ? 'رقم الهاتف' : 'Phone Number'}
                type={mode === 'login' ? 'text' : 'tel'}
                placeholder=""
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                dir="ltr"
                className="ps-10"
              />
              <Phone className="w-4 h-4 text-slate-400 absolute start-3.5 top-10" />
            </div>

            {mode === 'register' && (
              <>
                <Input
                  label={dict.parentPhone}
                  type="tel"
                  placeholder="01099999999"
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  dir="ltr"
                />

                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'ar' ? 'نظام الحضور والرسوم' : 'Attendance Mode & Rate'}
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setAttendanceMode('offline')}
                      className={`p-3 rounded-xl border text-start transition cursor-pointer ${
                        attendanceMode === 'offline'
                          ? 'border-[#065F46] bg-emerald-50/80 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-200 ring-2 ring-emerald-700/20'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="font-bold text-xs">
                        {lang === 'ar' ? 'حضور بالمقر (أوفلاين)' : 'In-Center (Offline)'}
                      </div>
                      <div className="text-[11px] text-[#D97706] font-bold mt-0.5">
                        {lang === 'ar' ? '50 ج.م / الشهر' : '50 EGP / month'}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                        {lang === 'ar' ? 'عدا الخميس والجمعة (10 ص - 4 م)' : 'Except Thu & Fri (10 AM - 4 PM)'}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAttendanceMode('online')}
                      className={`p-3 rounded-xl border text-start transition cursor-pointer ${
                        attendanceMode === 'online'
                          ? 'border-[#065F46] bg-emerald-50/80 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-200 ring-2 ring-emerald-700/20'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="font-bold text-xs">
                        {lang === 'ar' ? 'أونلاين (شهرياً)' : 'Online (Monthly)'}
                      </div>
                      <div className="text-[11px] text-[#D97706] font-bold mt-0.5">
                        {lang === 'ar' ? '200 ج.م / الشهر' : '200 EGP / month'}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                        {lang === 'ar' ? '3 أيام في الأسبوع بالتنسيق بين المعلم والطالب' : '3 days/week coordinated with teacher'}
                      </div>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label={lang === 'ar' ? 'سن الطالب' : 'Age'}
                    type="number"
                    min={4}
                    max={99}
                    placeholder={lang === 'ar' ? 'مثال: 12' : 'e.g., 12'}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    required
                  />
                  <Select
                    label={lang === 'ar' ? 'نوع التعليم' : 'Education Type'}
                    value={educationType}
                    onChange={(e) => setEducationType(e.target.value as 'azhar' | 'general')}
                  >
                    <option value="azhar">{lang === 'ar' ? 'أزهر' : 'Al-Azhar'}</option>
                    <option value="general">{lang === 'ar' ? 'عام' : 'General'}</option>
                  </Select>
                </div>

                <Select
                  label={lang === 'ar' ? 'المرحلة الدراسية' : 'Education Stage'}
                  value={educationStage}
                  onChange={(e) => setEducationStage(e.target.value)}
                >
                  <option value="رياض أطفال">{lang === 'ar' ? 'رياض أطفال' : 'Kindergarten'}</option>
                  <option value="ابتدائي">{lang === 'ar' ? 'ابتدائي' : 'Primary'}</option>
                  <option value="إعدادي">{lang === 'ar' ? 'إعدادي' : 'Preparatory'}</option>
                  <option value="ثانوي">{lang === 'ar' ? 'ثانوي' : 'Secondary'}</option>
                  <option value="جامعي">{lang === 'ar' ? 'جامعي' : 'University'}</option>
                  <option value="خريج / أخرى">{lang === 'ar' ? 'خريج / أخرى' : 'Graduate / Other'}</option>
                </Select>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <Input
                    label={lang === 'ar' ? 'الدولة' : 'Country'}
                    placeholder={lang === 'ar' ? 'مصر / أخرى' : 'Egypt / Country'}
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    required
                  />
                  <Input
                    label={lang === 'ar' ? 'المحافظة' : 'Governorate'}
                    placeholder={lang === 'ar' ? 'المحافظة' : 'Governorate'}
                    value={governorate}
                    onChange={(e) => setGovernorate(e.target.value)}
                    required
                  />
                  <Input
                    label={lang === 'ar' ? 'القرية / المدينة' : 'Village / City'}
                    placeholder={lang === 'ar' ? 'القرية أو المدينة' : 'Village / City'}
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1">
                  <Select
                    label={lang === 'ar' ? 'أنت في أي سورة حالياً؟' : 'Which Surah are you currently at?'}
                    value={currentSurah}
                    onChange={(e) => setCurrentSurah(Number(e.target.value))}
                  >
                    {surahs.length === 0 ? (
                      <option value={114}>114. سورة الناس</option>
                    ) : (
                      [...surahs]
                        .sort((a, b) => b.number - a.number)
                        .map((s) => (
                          <option key={s.number} value={s.number}>
                            {s.number}. {s.name_ar}
                          </option>
                        ))
                    )}
                  </Select>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    {lang === 'ar'
                      ? 'البداية لدينا من سورة الناس؛ إذا اخترت سورة قبلها فسيبدأ اختبار تقييم مستوى من هذه السورة إلى الناس.'
                      : 'We start from An-Nas (114); selecting an earlier Surah starts a placement test from it to An-Nas.'}
                  </p>
                </div>
              </>
            )}

            <div className="relative">
              <Input
                label={dict.password}
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                dir="ltr"
                className="ps-10"
              />
              <Lock className="w-4 h-4 text-slate-400 absolute start-3.5 top-10" />
            </div>

            <Button type="submit" size="lg" className="w-full alwah-shimmer-btn" disabled={submitting}>
              {submitting
                ? mode === 'login'
                  ? dict.checking
                  : dict.creatingAccount
                : mode === 'login'
                ? dict.loginBtn
                : dict.registerBtn}
            </Button>
          </form>

          {googleClientId && (
            <div className="space-y-3">
              <div className="relative flex items-center justify-center text-xs text-slate-400">
                <span className="bg-white dark:bg-slate-900 px-3 z-10">{dict.orWith}</span>
                <div className="absolute inset-x-0 h-px bg-slate-200 dark:bg-slate-800" />
              </div>
              <div ref={googleBtnRef} className="flex justify-center" />
            </div>
          )}

          <div className="text-center">
            <button
              type="button"
              onClick={() => setMode((m) => (m === 'login' ? 'register' : 'login'))}
              className="text-sm font-bold text-[#065F46] dark:text-emerald-400 hover:underline cursor-pointer"
            >
              {mode === 'login' ? dict.noAccount : dict.haveAccount}
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}
