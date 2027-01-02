import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Clock, Globe, Lock, Moon, Phone, ShieldCheck, Sun, User, Video } from 'lucide-react';
import { AlwahLogo } from '../components/AlwahLogo';
import { Button, Card, Input, Select } from '../components/ui';
import { useAuth } from '../hooks/useAuth';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { useToast } from '../hooks/useToast';
import { authApi } from '../services/auth.api';
import { ApiError } from '../services/api';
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
  const isAr = lang === 'ar';
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [multipleAccounts, setMultipleAccounts] = useState<Array<{ name: string; student_code: string | null; role: string }>>([]);
  const [parentPhone, setParentPhone] = useState('');
  const [attendanceMode, setAttendanceMode] = useState<'offline' | 'online'>('offline');
  const [branch, setBranch] = useState<'المنشأة الجديدة' | 'تاج العجم'>('المنشأة الجديدة');
  const [age, setAge] = useState('');
  const [educationStage, setEducationStage] = useState('ابتدائي');
  const [educationType, setEducationType] = useState<'azhar' | 'general'>('azhar');
  const [country, setCountry] = useState(() => (lang === 'ar' ? 'مصر' : 'Egypt'));
  const [governorate, setGovernorate] = useState('');
  const [village, setVillage] = useState('');
  const [currentSurah, setCurrentSurah] = useState<number>(114);
  const [surahs, setSurahs] = useState<SurahMeta[]>([]);
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const googleBtnRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCountry((prev) => {
      if (isAr && prev === 'Egypt') return 'مصر';
      if (!isAr && prev === 'مصر') return 'Egypt';
      return prev;
    });
  }, [isAr]);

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
            showToast(isAr ? `مرحباً بك، ${user.name}` : `Welcome, ${user.name}`);
            const target =
              user.role === 'admin' ? '/admin' : user.role === 'teacher' ? '/teacher' : user.role === 'parent' ? '/parent' : '/student';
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
  }, [googleClientId, theme, isAr, loginWithGoogle, navigate, showToast]);

  const handlePickAccount = async (studentCode: string) => {
    setSubmitting(true);
    try {
      const user = await login(studentCode, password);
      showToast(isAr ? `مرحباً بك، ${user.name}` : `Welcome, ${user.name}`);
      const target = user.role === 'admin' ? '/admin' : user.role === 'teacher' ? '/teacher' : user.role === 'parent' ? '/parent' : '/student';
      navigate(target, { replace: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Authentication failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMultipleAccounts([]);
    try {
      if (mode === 'forgot') {
        const res = await authApi.forgotPassword(phone.trim());
        showToast(res.message);
        setMode('reset');
        return;
      }
      if (mode === 'reset') {
        await authApi.resetPassword({
          identifier: phone.trim(),
          otp_code: otpCode.trim(),
          new_password: password,
        });
        showToast(isAr ? 'تم تغيير كلمة المرور بنجاح، يمكنك الدخول الآن' : 'Password updated! You can now sign in.');
        setMode('login');
        setOtpCode('');
        setPassword('');
        return;
      }

      const user =
        mode === 'login'
          ? await login(phone.trim(), password)
          : await register({
              name: name.trim(),
              phone: phone.trim(),
              email: email.trim() || undefined,
              parent_phone: parentPhone.trim() || undefined,
              attendance_mode: attendanceMode,
              branch,
              age: age ? Number(age) : undefined,
              education_stage: educationStage.trim() || undefined,
              education_type: educationType,
              country: country.trim() || (isAr ? 'مصر' : 'Egypt'),
              governorate: governorate.trim() || undefined,
              village: village.trim() || undefined,
              current_surah: currentSurah,
              password,
            });
      showToast(isAr ? `مرحباً بك، ${user.name}` : `Welcome, ${user.name}`);
      if (mode === 'register' && currentSurah < 114) {
        navigate('/student?placement=1', { replace: true });
      } else {
        const target =
          user.role === 'admin' ? '/admin' : user.role === 'teacher' ? '/teacher' : user.role === 'parent' ? '/parent' : '/student';
        navigate(target, { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'MULTIPLE_ACCOUNTS') {
        const details = err.details as { accounts?: Array<{ name: string; student_code: string | null; role: string }> } | undefined;
        if (details?.accounts && details.accounts.length > 0) {
          setMultipleAccounts(details.accounts);
        }
      }
      showToast(err instanceof Error ? err.message : isAr ? 'تعذر تسجيل الدخول' : 'Authentication failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const hoursCard = (
    <div className="rounded-2xl bg-white/[0.06] backdrop-blur-xs border border-[#C9A14A]/25 p-4 text-xs space-y-2.5 text-emerald-50">
      <div className="font-semibold text-[#E6C574] text-xs flex items-center gap-1.5 tracking-wide">
        <Clock className="w-3.5 h-3.5" />
        <span>{isAr ? 'مواعيد العمل والرسوم الشهرية' : 'Schedule & Monthly Tuition'}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="rounded-xl bg-black/20 border border-white/10 p-3 space-y-1">
          <div className="font-semibold text-white">
            {isAr ? 'الحضور بالمقر (أوفلاين)' : 'In-Center (Offline)'}
          </div>
          <div className="text-[11px] text-emerald-100/75">
            {isAr ? (
              <>
                عدا الخميس والجمعة <span className="whitespace-nowrap">(10 ص – 4 م)</span>
              </>
            ) : (
              'Except Thu & Fri (10 AM – 4 PM)'
            )}
          </div>
          <div className="text-sm font-bold text-[#E6C574] tabular-nums whitespace-nowrap pt-0.5">
            {isAr ? '50 ج.م / شهرياً' : '50 EGP / mo'}
          </div>
        </div>
        <div className="rounded-xl bg-black/20 border border-white/10 p-3 space-y-1">
          <div className="font-semibold text-white">
            {isAr ? 'الأونلاين (عرب وأعاجم)' : 'Online (AR & Non-Native)'}
          </div>
          <div className="text-[11px] text-emerald-100/75">
            {isAr ? '3 أيام أسبوعياً بالتنسيق مع المعلم' : '3 days/week with teacher'}
          </div>
          <div className="text-sm font-bold text-[#E6C574] tabular-nums whitespace-nowrap pt-0.5">
            {isAr ? '200 ج.م / شهرياً' : '200 EGP / mo'}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen grid lg:h-dvh lg:grid-cols-12 lg:overflow-hidden bg-[#FAF8F4] dark:bg-[#060E0B] text-[#0F1B17] dark:text-[#F3F1EA] transition-colors">
      {/* Architectural Hero Panel */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 islamic-pattern-bg text-white flex-col justify-between p-12 xl:p-14 border-e border-[#C9A14A]/20 lg:h-full lg:overflow-y-auto">
        <div className="flex items-center gap-3.5 relative z-10">
          <div className="ring-1 ring-[#C9A14A]/45 rounded-2xl p-1 bg-black/20 backdrop-blur-xs">
            <AlwahLogo size={44} />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">{dict.brand}</h1>
            <p className="text-xs text-[#E6C574]/90">{dict.subtitle}</p>
          </div>
        </div>

        <div className="space-y-7 max-w-xl relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#C9A14A]/15 border border-[#E6C574]/30 text-[#F1D99B] text-xs font-medium backdrop-blur-xs">
            <Globe className="w-3.5 h-3.5" />
            <span>
              {isAr
                ? 'منصة ثنائية اللغة (عربي / English) • للعرب وغير الناطقين بالعربية'
                : 'Bilingual AR / EN • Built for Arabic & Non-Native Learners'}
            </span>
          </div>

          <div className="space-y-3">
            <p
              className="text-4xl xl:text-[42px] font-bold leading-[1.45] text-[#FBF7ED]"
              style={{ fontFamily: "'Amiri', serif" }}
            >
              «خَيْرُكُمْ مَنْ تَعَلَّمَ القُرْآنَ وَعَلَّمَهُ»
            </p>
            <div className="w-16 h-[2px] bg-gradient-to-l from-[#D4B05F] to-transparent" />
          </div>

          <p className="text-emerald-50/80 text-sm leading-7 max-w-lg">
            {isAr
              ? 'تجربة تعليمية هادئة وموثوقة: حلقات مباشرة فائقة الثبات عبر SFU وWebSocket وTURN، سبورة تفاعلية بمشاركة المعلم والطالب، 14 لعبة تفاعلية للأطفال، متابعة اللوح والماضي، ومساعد ذكي للقرآن والتجويد.'
              : 'A calm, modern learning studio: ultra-stable live rooms powered by SFU, WebSockets, and TURN, shared interactive whiteboard, 14 educational games, daily recitation tracking, and an AI Quran & Tajweed tutor.'}
          </p>

          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3.5 space-y-1.5 backdrop-blur-xs">
              <Video className="w-4 h-4 text-[#E6C574]" />
              <div className="font-semibold text-white">{isAr ? 'حلقات ثابتة' : 'Stable Calls'}</div>
              <div className="text-[11px] text-emerald-100/70">SFU · WS · TURN</div>
            </div>
            <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3.5 space-y-1.5 backdrop-blur-xs">
              <BookOpen className="w-4 h-4 text-[#E6C574]" />
              <div className="font-semibold text-white">{isAr ? 'عرب وأعاجم' : 'AR & Global'}</div>
              <div className="text-[11px] text-emerald-100/70">{isAr ? 'مصحف + 14 لعبة' : 'Mushaf + 14 Games'}</div>
            </div>
            <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3.5 space-y-1.5 backdrop-blur-xs">
              <ShieldCheck className="w-4 h-4 text-[#E6C574]" />
              <div className="font-semibold text-white">{isAr ? 'توثيق كامل' : 'Full Audit'}</div>
              <div className="text-[11px] text-emerald-100/70">{isAr ? 'دخول وتسميع وتقارير' : 'Auth & Reports'}</div>
            </div>
          </div>

          {hoursCard}
        </div>

        <div className="text-xs text-emerald-100/60 relative z-10 flex items-center justify-between">
          <span>© {new Date().getFullYear()} {dict.brand}</span>
          <span className="text-[#E6C574]/70">{isAr ? 'الجمعية الشرعية' : 'Al-Jam‘iyyah Al-Shar‘iyyah'}</span>
        </div>
      </div>

      {/* Auth Form Panel */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col p-5 sm:p-10 relative lg:h-full lg:overflow-hidden">
        <div className="absolute top-4 end-4 flex items-center gap-2 z-20">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-lg border border-black/10 dark:border-emerald-200/15 bg-white dark:bg-[#0D1C17] text-[#3C4B45] dark:text-[#E6C574] cursor-pointer hover:border-[#C9A14A]/50 transition"
            title={theme === 'dark' ? dict.lightMode : dict.darkMode}
            aria-label={theme === 'dark' ? dict.lightMode : dict.darkMode}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-black/10 dark:border-emerald-200/15 bg-white dark:bg-[#0D1C17] text-xs font-semibold text-[#0F1B17] dark:text-[#F3F1EA] cursor-pointer hover:border-[#C9A14A]/50 transition"
          >
            <Globe className="w-3.5 h-3.5 text-[#065F46] dark:text-[#E6C574]" />
            <span>{isAr ? 'EN' : 'عربي'}</span>
          </button>
        </div>

        <div className="flex w-full flex-1 flex-col items-center lg:min-h-0 lg:overflow-y-auto lg:pt-10">
          <div className="w-full max-w-[440px] space-y-5 mt-12 lg:mt-0 lg:my-auto">
          <Card className="w-full p-6 sm:p-8 space-y-5 border-black/8 dark:border-emerald-200/12">
            <div className="text-center space-y-2">
              <div className="flex flex-col items-center gap-1.5 lg:hidden mb-2">
                <div className="ring-1 ring-[#C9A14A]/40 rounded-2xl p-1 bg-[#064E3B]/10">
                  <AlwahLogo size={46} />
                </div>
                <div className="font-bold text-lg text-[#064E3B] dark:text-[#E6C574]">{dict.brand}</div>
                <div className="text-[11px] font-medium text-[#5E6D67] dark:text-[#8FA39B]">{dict.subtitle}</div>
              </div>

              {(mode === 'login' || mode === 'register') && (
                <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F2EEE5] dark:bg-[#0D1C17] border border-black/6 dark:border-emerald-200/10 mb-3">
                  <button
                    type="button"
                    onClick={() => {
                      setMultipleAccounts([]);
                      setMode('login');
                    }}
                    className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      mode === 'login'
                        ? 'bg-white dark:bg-[#143026] text-[#064E3B] dark:text-[#E6C574] shadow-xs'
                        : 'text-[#5E6D67] dark:text-[#8FA39B] hover:text-[#0F1B17] dark:hover:text-white'
                    }`}
                  >
                    {dict.loginTitle}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMultipleAccounts([]);
                      setMode('register');
                    }}
                    className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      mode === 'register'
                        ? 'bg-white dark:bg-[#143026] text-[#064E3B] dark:text-[#E6C574] shadow-xs'
                        : 'text-[#5E6D67] dark:text-[#8FA39B] hover:text-[#0F1B17] dark:hover:text-white'
                    }`}
                  >
                    {isAr ? 'حساب طالب جديد' : 'Create Account'}
                  </button>
                </div>
              )}

              <h2 className="text-xl font-bold text-[#0F1B17] dark:text-[#F3F1EA] tracking-tight">
                {mode === 'login'
                  ? dict.loginTitle
                  : mode === 'register'
                    ? dict.registerTitle
                    : mode === 'forgot'
                      ? dict.forgotTitle
                      : dict.resetTitle}
              </h2>
              <p className="text-xs text-[#5E6D67] dark:text-[#8FA39B] leading-relaxed">
                {mode === 'login'
                  ? googleClientId
                    ? dict.loginSubGoogle
                    : dict.loginSub
                  : mode === 'register'
                    ? dict.registerSub
                    : mode === 'forgot'
                      ? dict.forgotSub
                      : dict.resetSub}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div className="relative">
                  <Input
                    label={dict.fullName}
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="ps-10"
                  />
                  <User className="w-4 h-4 text-slate-400 absolute start-3.5 top-10 pointer-events-none" />
                </div>
              )}

              <div className="relative">
                <Input
                  label={
                    mode === 'forgot' || mode === 'reset'
                      ? isAr
                        ? 'الهاتف / كود الطالب / البريد'
                        : 'Phone / Student Code / Email'
                      : mode === 'login'
                        ? dict.phone
                        : isAr
                          ? 'رقم الهاتف'
                          : 'Phone Number'
                  }
                  type={mode === 'register' ? 'tel' : 'text'}
                  autoComplete="username"
                  placeholder={mode === 'register' ? '01012345678' : ''}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  dir="ltr"
                  className="ps-10 text-left"
                />
                <Phone className="w-4 h-4 text-slate-400 absolute top-10 left-3.5 pointer-events-none" />
              </div>

              {mode === 'register' && (
                <>
                  <Input
                    label={isAr ? 'البريد الإلكتروني / Gmail (اختياري)' : 'Email / Gmail (Optional)'}
                    type="email"
                    autoComplete="email"
                    placeholder="example@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    dir="ltr"
                  />
                  <Input
                    label={dict.parentPhone}
                    type="tel"
                    placeholder="01099999999"
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    dir="ltr"
                  />

                  <Select
                    label={isAr ? 'الفرع' : 'Branch'}
                    value={branch}
                    onChange={(e) => setBranch(e.target.value as 'المنشأة الجديدة' | 'تاج العجم')}
                  >
                    <option value="المنشأة الجديدة">{dict.branchMain}</option>
                    <option value="تاج العجم">{dict.branchTaj}</option>
                  </Select>

                  <div className="space-y-1.5">
                    <span className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      {isAr ? 'نظام الحضور والرسوم' : 'Attendance Mode & Rate'}
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setAttendanceMode('offline')}
                        className={`p-3 rounded-xl border text-start transition cursor-pointer ${
                          attendanceMode === 'offline'
                            ? 'border-[#065F46] bg-emerald-50/80 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-200 ring-2 ring-emerald-700/20'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="font-bold text-xs text-inherit">
                          {isAr ? 'حضور بالمقر (أوفلاين)' : 'In-Center (Offline)'}
                        </div>
                        <div className="text-[11px] text-[#D97706] dark:text-amber-300 font-bold mt-0.5 whitespace-nowrap">
                          {isAr ? '50 ج.م / شهرياً' : '50 EGP/month'}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                          {isAr ? 'عدا الخميس والجمعة (10 ص - 4 م)' : 'Except Thu & Fri (10 AM - 4 PM)'}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAttendanceMode('online')}
                        className={`p-3 rounded-xl border text-start transition cursor-pointer ${
                          attendanceMode === 'online'
                            ? 'border-[#065F46] bg-emerald-50/80 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-200 ring-2 ring-emerald-700/20'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="font-bold text-xs text-inherit">
                          {isAr ? 'أونلاين (شهرياً)' : 'Online (Monthly)'}
                        </div>
                        <div className="text-[11px] text-[#D97706] dark:text-amber-300 font-bold mt-0.5 whitespace-nowrap">
                          {isAr ? '200 ج.م / شهرياً' : '200 EGP/month'}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                          {isAr ? '3 أيام أسبوعياً بالتنسيق مع المعلم' : '3 days/week coordinated with teacher'}
                        </div>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      label={isAr ? 'سن الطالب' : 'Age'}
                      type="number"
                      min={4}
                      max={99}
                      placeholder={isAr ? 'مثال: 12' : 'e.g., 12'}
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      required
                    />
                    <Select
                      label={isAr ? 'نوع التعليم' : 'Education Type'}
                      value={educationType}
                      onChange={(e) => setEducationType(e.target.value as 'azhar' | 'general')}
                    >
                      <option value="azhar">{isAr ? 'أزهر' : 'Al-Azhar'}</option>
                      <option value="general">{isAr ? 'عام' : 'General'}</option>
                    </Select>
                  </div>

                  <Select
                    label={isAr ? 'المرحلة الدراسية' : 'Education Stage'}
                    value={educationStage}
                    onChange={(e) => setEducationStage(e.target.value)}
                  >
                    <option value="رياض أطفال">{isAr ? 'رياض أطفال' : 'Kindergarten'}</option>
                    <option value="ابتدائي">{isAr ? 'ابتدائي' : 'Primary'}</option>
                    <option value="إعدادي">{isAr ? 'إعدادي' : 'Preparatory'}</option>
                    <option value="ثانوي">{isAr ? 'ثانوي' : 'Secondary'}</option>
                    <option value="جامعي">{isAr ? 'جامعي' : 'University'}</option>
                    <option value="خريج / أخرى">{isAr ? 'خريج / أخرى' : 'Graduate / Other'}</option>
                  </Select>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <Input
                      label={isAr ? 'الدولة' : 'Country'}
                      placeholder={isAr ? 'مثال: مصر' : 'e.g., Egypt'}
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      required
                    />
                    <Input
                      label={isAr ? 'المحافظة / الولاية' : 'State / Province'}
                      placeholder={isAr ? 'مثال: القاهرة' : 'e.g., Cairo'}
                      value={governorate}
                      onChange={(e) => setGovernorate(e.target.value)}
                      required
                    />
                    <Input
                      label={isAr ? 'القرية / المدينة' : 'City / Town'}
                      placeholder={isAr ? 'اكتب اسم مدينتك' : 'Enter city'}
                      value={village}
                      onChange={(e) => setVillage(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1">
                    <Select
                      label={isAr ? 'أنت في أي سورة حالياً؟' : 'Which Surah are you currently at?'}
                      value={currentSurah}
                      onChange={(e) => setCurrentSurah(Number(e.target.value))}
                    >
                      {surahs.length === 0 ? (
                        <option value={114}>{isAr ? '114. سورة الناس' : '114. Surah An-Nas'}</option>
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
                      {isAr
                        ? 'البداية لدينا من سورة الناس؛ إذا اخترت سورة قبلها فسيبدأ اختبار تقييم مستوى من هذه السورة إلى الناس.'
                        : 'We start from An-Nas (114); selecting an earlier Surah starts a placement test from it to An-Nas.'}
                    </p>
                  </div>
                </>
              )}

              {mode === 'reset' && (
                <Input
                  label={dict.otpLabel}
                  type="text"
                  placeholder="123456"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  required
                  dir="ltr"
                />
              )}

              {mode !== 'forgot' && (
                <div className="relative">
                  <Input
                    label={mode === 'reset' ? dict.newPasswordLabel : dict.password}
                    type="password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    dir="ltr"
                    className="ps-10 text-left"
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-10 pointer-events-none" />
                </div>
              )}

              {multipleAccounts.length > 0 && (
                <div className="rounded-xl border border-amber-300 bg-amber-50/80 dark:bg-amber-950/30 p-3 space-y-2">
                  <div className="text-xs font-extrabold text-amber-900 dark:text-amber-300">
                    {isAr
                      ? 'يوجد أكثر من طالب مسجل بهذا الكود/الرقم — اختر الطالب للدخول:'
                      : 'Multiple student accounts match — choose your account:'}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {multipleAccounts.map((acc, idx) => (
                      <button
                        key={`${acc.student_code ?? idx}`}
                        type="button"
                        onClick={() => acc.student_code && handlePickAccount(acc.student_code)}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-800 text-xs font-bold text-slate-900 dark:text-slate-100 hover:bg-emerald-50 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <span>{acc.name}</span>
                        <span className="font-mono text-[#065F46] dark:text-emerald-400">{acc.student_code}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <Button type="submit" size="lg" className="w-full alwah-shimmer-btn" disabled={submitting}>
                {submitting
                  ? dict.checking
                  : mode === 'login'
                    ? dict.loginBtn
                    : mode === 'register'
                      ? dict.registerBtn
                      : mode === 'forgot'
                        ? dict.sendOtpBtn
                        : dict.resetBtn}
              </Button>

              {mode === 'login' && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setMode('forgot')}
                    className="text-xs font-bold text-[#D97706] dark:text-amber-400 hover:underline cursor-pointer"
                  >
                    {dict.forgotLink}
                  </button>
                </div>
              )}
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

            <div className="text-center space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMultipleAccounts([]);
                  setMode((m) => (m === 'login' ? 'register' : 'login'));
                }}
                className="text-sm font-bold text-[#065F46] dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {mode === 'login' ? dict.noAccount : dict.haveAccount}
              </button>
            </div>
          </Card>

          {/* Show schedule & fees compactly on mobile/tablet too */}
          <div className="lg:hidden rounded-2xl islamic-pattern-bg p-1">
            {hoursCard}
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
