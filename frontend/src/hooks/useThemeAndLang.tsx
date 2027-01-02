import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark';
export type AppLang = 'ar' | 'en';

const DICTIONARY = {
  ar: {
    brand: 'أكاديمية أَلْوَاح',
    subtitle: 'الجمعية الشرعية — رحلة علم تبدأ من الجذور وتستمر بلا حدود',
    loginTitle: 'تسجيل الدخول',
    registerTitle: 'فتح حساب طالب جديد',
    loginSub: 'أدخل رقم الهاتف أو كود الطالب وكلمة المرور',
    registerSub: 'أنشئ حسابك لمتابعة حفظك وحلقاتك أونلاين',
    phone: 'رقم الهاتف أو كود الطالب',
    parentPhone: 'هاتف ولي الأمر (اختياري)',
    fullName: 'الاسم الكامل',
    password: 'كلمة المرور',
    loginBtn: 'دخول إلى المنصة',
    registerBtn: 'إنشاء حساب طالب',
    forgotTitle: 'نسيت كلمة السر',
    forgotSub: 'أدخل رقم الهاتف أو كود الطالب أو البريد الإلكتروني لإرسال رمز الاستعادة',
    forgotLink: 'نسيت كلمة السر؟',
    sendOtpBtn: 'إرسال رمز الاستعادة',
    resetTitle: 'تعيين كلمة مرور جديدة',
    resetSub: 'أدخل رمز الاستعادة (6 أرقام) وكلمة المرور الجديدة',
    otpLabel: 'رمز الاستعادة (6 أرقام)',
    newPasswordLabel: 'كلمة المرور الجديدة',
    resetBtn: 'تغيير كلمة المرور',
    loginSubGoogle: 'أدخل رقم الهاتف أو كود الطالب أو استخدم حساب جوجل',
    branchMain: 'فرع المنشأة الجديدة',
    branchTaj: 'فرع تاج العجم',
    defaultCountry: 'مصر',
    checking: 'جاري التحقق...',
    creatingAccount: 'جاري إنشاء الحساب...',
    noAccount: 'طالب جديد؟ افتح حساباً الآن',
    haveAccount: 'لديك حساب بالفعل؟ سجل الدخول',
    orWith: 'أو المتابعة عبر',
    logout: 'تسجيل الخروج',
    adminRole: 'مدير الأكاديمية',
    teacherRole: 'معلم تحفيظ',
    studentRole: 'طالب',
    darkMode: 'الوضع الليلي',
    lightMode: 'الوضع النهاري',
    aiTitle: 'المساعد الذكي — ألواح AI',
    aiSubtitle: 'يفهم الآيات والتجويد ويساعدك في خطة الحفظ',
    aiPlaceholder: 'اسألني عن معنى آية، حكم تجويد، أو خطة مراجعة...',
    aiSend: 'إرسال',
    nav: {
      '/admin': 'لوحة القيادة',
      '/admin/students': 'إدارة الطلاب',
      '/admin/users': 'المعلمون والمستخدمون',
      '/admin/classes': 'الحلقات',
      '/admin/finances': 'الإيرادات والتحصيل',
      '/admin/expenses': 'المصروفات',
      '/admin/salaries': 'الرواتب',
      '/admin/reports': 'التقارير والأوائل',
      '/ijazat': 'الإجازات والبرامج',
      '/competitions': 'المسابقات',
      '/admin/certificates': 'لوحة الشرف',
      '/admin/books': 'المكتبة العلمية',
      '/teacher': 'لوحة المعلم',
      '/teacher/students': 'جميع الطلاب',
      '/teacher/recitation': 'تسجيل التسميع',
      '/teacher/sessions': 'الحلقات أونلاين',
      '/student': 'الرئيسية',
      '/student/schedule': 'سجل التسميع',
      '/student/sessions': 'الحلقات والمقرأة',
      '/student/certificates': 'لوحة الشرف',
      '/student/library': 'المكتبة',
      '/mushaf': 'المصحف الإلكتروني',
      '/assistant': 'المساعد الذكي AI',
      '/admin/ai-providers': 'خدمات الذكاء الاصطناعي والمودلات',
      '/admin/bot-control': 'إدارة البوت العلمي',
      '/admin/ai-components': 'معرض المكونات الذكية',
      '/parent': 'بوابة ولي الأمر',
      '/calendar': 'تقويم الحصص',
      '/inbox': 'صندوق الرسائل',
      '/teacher/timetable': 'جدول الأوقات المتاحة',
      '/teacher/salary': 'المستحقات والرواتب',
      '/class-reports': 'تقارير الحصص',
      '/help': 'المساعدة والدعم',
      '/profile': 'ملفي الشخصي',
      '/settings': 'الإعدادات',
    } as Record<string, string>,
  },
  en: {
    brand: 'Alwah Academy',
    subtitle: 'Al-Jamiyyah Al-Shariyyah — A Journey of Knowledge Without Limits',
    loginTitle: 'Sign In',
    registerTitle: 'Create Student Account',
    loginSub: 'Sign in with your phone number or student code and password',
    registerSub: 'Create your student account to track memorization & live classes',
    phone: 'Phone Number or Student Code',
    parentPhone: 'Parent Phone (Optional)',
    fullName: 'Full Name',
    password: 'Password',
    loginBtn: 'Sign In',
    registerBtn: 'Create Account',
    forgotTitle: 'Forgot Password',
    forgotSub: 'Enter your phone number, student code, or email to receive a reset code',
    forgotLink: 'Forgot password?',
    sendOtpBtn: 'Send Reset Code',
    resetTitle: 'Set New Password',
    resetSub: 'Enter the 6-digit reset code and your new password',
    otpLabel: 'Reset Code (6 digits)',
    newPasswordLabel: 'New Password',
    resetBtn: 'Update Password',
    loginSubGoogle: 'Sign in with your phone/student code or Google account',
    branchMain: 'Al-Mansha’a Al-Jadidah Branch',
    branchTaj: 'Taj Al-Ajam Branch',
    defaultCountry: 'Egypt',
    checking: 'Verifying...',
    creatingAccount: 'Creating account...',
    noAccount: 'New student? Create an account',
    haveAccount: 'Already have an account? Sign in',
    orWith: 'Or continue with',
    logout: 'Sign Out',
    adminRole: 'Academy Admin',
    teacherRole: 'Quran Teacher',
    studentRole: 'Student',
    darkMode: 'Dark Mode',
    lightMode: 'Light Mode',
    aiTitle: 'Alwah Smart AI Assistant',
    aiSubtitle: 'Deep understanding of Tafsir, Tajweed & memorization plans',
    aiPlaceholder: 'Ask about an Ayah meaning, Tajweed rule, or revision plan...',
    aiSend: 'Send',
    nav: {
      '/admin': 'Dashboard',
      '/admin/students': 'Students',
      '/admin/users': 'Teachers & Users',
      '/admin/classes': 'Classes',
      '/admin/finances': 'Revenues & Collections',
      '/admin/expenses': 'Expenses',
      '/admin/salaries': 'Salaries',
      '/admin/reports': 'Reports & Top Students',
      '/ijazat': 'Ijazat & Programs',
      '/competitions': 'Competitions',
      '/admin/certificates': 'Certificates',
      '/admin/books': 'Library',
      '/teacher': 'Teacher Home',
      '/teacher/students': 'All Students',
      '/teacher/recitation': 'Log Recitation',
      '/teacher/sessions': 'Online Sessions',
      '/student': 'Overview',
      '/student/schedule': 'Recitation Log',
      '/student/sessions': 'Live Sessions',
      '/student/certificates': 'Certificates',
      '/student/library': 'Library',
      '/mushaf': 'Electronic Mushaf',
      '/assistant': 'Smart AI Assistant',
      '/admin/ai-providers': 'AI Services & Models',
      '/admin/bot-control': 'AI Bot Control',
      '/admin/ai-components': 'UI Component Lab',
      '/parent': 'Parent Portal',
      '/calendar': 'Classes Calendar',
      '/inbox': 'Messages Inbox',
      '/teacher/timetable': 'Time Table',
      '/teacher/salary': 'Salary Report',
      '/class-reports': 'Class Reports',
      '/help': 'Help & Support',
      '/profile': 'My Profile',
      '/settings': 'Settings',
    } as Record<string, string>,
  },
};

interface ThemeLangContextValue {
  theme: ThemeMode;
  lang: AppLang;
  toggleTheme: () => void;
  toggleLang: () => void;
  dict: (typeof DICTIONARY)['ar'];
}

const ThemeLangContext = createContext<ThemeLangContextValue | null>(null);

export function ThemeLangProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('alwah_theme_v2');
    return saved === 'light' ? 'light' : 'dark';
  });

  const [lang, setLang] = useState<AppLang>(() => {
    const saved = localStorage.getItem('alwah_lang');
    return saved === 'en' ? 'en' : 'ar';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('alwah_theme_v2', theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title =
      lang === 'ar'
        ? 'أكاديمية أَلْوَاح | الجمعية الشرعية — رحلة علم تبدأ من الجذور وتستمر بلا حدود'
        : 'Alwah Academy | Quran & Arabic Learning Platform';
    localStorage.setItem('alwah_lang', lang);
  }, [lang]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));
  }, []);

  return (
    <ThemeLangContext.Provider
      value={{ theme, lang, toggleTheme, toggleLang, dict: DICTIONARY[lang] }}
    >
      {children}
    </ThemeLangContext.Provider>
  );
}

export function useThemeAndLang() {
  const ctx = useContext(ThemeLangContext);
  if (!ctx) throw new Error('useThemeAndLang must be used inside ThemeLangProvider');
  return ctx;
}
