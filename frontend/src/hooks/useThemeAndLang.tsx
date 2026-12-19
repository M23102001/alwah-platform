import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark';
export type AppLang = 'ar' | 'en';

const DICTIONARY = {
  ar: {
    brand: 'أكاديمية أَلْوَاح',
    subtitle: 'أكاديمية ألواح لتحفيظ القرآن الكريم',
    loginTitle: 'تسجيل الدخول',
    registerTitle: 'فتح حساب طالب جديد',
    loginSub: 'أدخل رقم الهاتف أو اسم المستخدم وكلمة المرور',
    registerSub: 'أنشئ حسابك لمتابعة حفظك وحلقاتك أونلاين',
    phone: 'رقم الهاتف أو كود الطالب',
    parentPhone: 'هاتف ولي الأمر (اختياري)',
    fullName: 'الاسم الكامل',
    password: 'كلمة المرور',
    loginBtn: 'دخول إلى المنصة',
    registerBtn: 'إنشاء حساب طالب',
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
      '/admin/users': 'المستخدمون والطلاب',
      '/admin/classes': 'الحلقات',
      '/admin/finances': 'المالية',
      '/admin/salaries': 'الرواتب',
      '/admin/reports': 'التقارير والأوائل',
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
    } as Record<string, string>,
  },
  en: {
    brand: 'Alwah Academy',
    subtitle: 'Quran Memorization Academy',
    loginTitle: 'Sign In',
    registerTitle: 'Create Student Account',
    loginSub: 'Sign in with your phone/username or Google account',
    registerSub: 'Create your student account to track memorization & live classes',
    phone: 'Phone, Code, or Username',
    parentPhone: 'Parent Phone (Optional)',
    fullName: 'Full Name',
    password: 'Password',
    loginBtn: 'Sign In',
    registerBtn: 'Create Account',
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
      '/admin/users': 'Users & Students',
      '/admin/classes': 'Classes',
      '/admin/finances': 'Finances',
      '/admin/salaries': 'Salaries',
      '/admin/reports': 'Reports & Top Students',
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
    const saved = localStorage.getItem('alwah_theme');
    return saved === 'dark' ? 'dark' : 'light';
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
    localStorage.setItem('alwah_theme', theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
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
