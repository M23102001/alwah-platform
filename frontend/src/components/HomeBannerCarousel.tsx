import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Award, BookOpen, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { useThemeAndLang } from '../hooks/useThemeAndLang';

interface SlideItem {
  id: string;
  badgeAr: string;
  badgeEn: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  ctaAr: string;
  ctaEn: string;
  to: string;
  accent: string;
  icon: typeof Award;
  image: string;
}

const SLIDES: SlideItem[] = [
  {
    id: 'ijazat',
    image: '/banners/banner-ijazah.jpg',
    badgeAr: 'مسار الأسانيد والإجازات',
    badgeEn: 'Sanad & Ijazat Program',
    titleAr: 'إجازات القرآن الكريم بالقراءات العشر ومتون التجويد',
    titleEn: 'Quran Ijazah with Connected Sanad & Tajweed Texts',
    descAr: 'برنامج متكامل لإتقان التلاوة والأسانيد المتصلة بإشراف مشايخ مجازين في فرعي المنشأة الجديدة وتاج العجم وأونلاين.',
    descEn: 'Structured certification tracks in Quran recitation, Tajweed, and Hadith under certified scholars.',
    ctaAr: 'استكشف الإجازات',
    ctaEn: 'Explore Ijazat',
    to: '/ijazat',
    accent: 'from-[#041F18]/95 via-[#06382B]/80 to-[#06382B]/35',
    icon: Award,
  },
  {
    id: 'mushaf',
    image: '/banners/banner-mushaf.jpg',
    badgeAr: 'المصحف الإلكتروني المعتمد',
    badgeEn: 'Official Tajweed Mushaf',
    titleAr: 'مصحف التجويد الملون الكامل — عرض واضح ومتزامن',
    titleEn: 'Full Color-Coded Tajweed Mushaf — Crystal Clear View',
    descAr: 'تصفح 604 صفحة برواية حفص مع تلوين أحكام التجويد ومزامنة الصفحة مباشرة داخل الحلقات المباشرة.',
    descEn: 'Browse all 604 pages with color-coded Tajweed rules and live page syncing inside classes.',
    ctaAr: 'افتح المصحف',
    ctaEn: 'Open Mushaf',
    to: '/mushaf',
    accent: 'from-[#052328]/95 via-[#083B3D]/80 to-[#052328]/35',
    icon: BookOpen,
  },
  {
    id: 'competitions',
    image: '/banners/banner-class-modal.jpg',
    badgeAr: 'التكريم والمسابقات القرآنية',
    badgeEn: 'Honoring & Competitions',
    titleAr: 'مسابقات أكاديمية أَلْوَاح ولوحة الشرف والأوائل',
    titleEn: 'Alwah Academy Competitions & Top Achievers',
    descAr: 'اختبارات إتمام السور، تكريم المتفوقين، وألعاب تعليمية تفاعلية للأطفال والعرب وغير الناطقين بالعربية.',
    descEn: 'Surah completion exams, student honoring, and interactive games for Arabic & non-native learners.',
    ctaAr: 'عرض المسابقات',
    ctaEn: 'View Competitions',
    to: '/competitions',
    accent: 'from-[#161B12]/95 via-[#0F2F23]/82 to-[#161B12]/35',
    icon: Star,
  },
];

export function HomeBannerCarousel() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, []);

  const slide = SLIDES[index]!;
  const Icon = slide.icon;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#041F18] text-white border border-[#C9A14A]/25 shadow-[0_14px_40px_-20px_rgba(4,31,24,0.75)]">
      <img
        src={slide.image}
        alt=""
        className="absolute inset-0 w-full h-full object-cover opacity-55 transition-all duration-700 pointer-events-none"
      />
      <div className={`absolute inset-0 bg-gradient-to-l ${isAr ? '' : 'bg-gradient-to-r'} ${slide.accent} pointer-events-none`} />

      <div className="relative z-10 p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6 min-h-[196px]">
        <div className="space-y-2.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#C9A14A]/18 border border-[#E6C574]/35 px-3 py-1 text-[11px] font-semibold text-[#F1D99B] backdrop-blur-xs">
            <Icon className="w-3.5 h-3.5" />
            <span>{isAr ? slide.badgeAr : slide.badgeEn}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold leading-snug tracking-tight text-white">
            {isAr ? slide.titleAr : slide.titleEn}
          </h2>
          <p className="text-xs sm:text-sm text-emerald-50/80 leading-relaxed max-w-xl">
            {isAr ? slide.descAr : slide.descEn}
          </p>
          <div className="pt-1.5">
            <Link
              to={slide.to}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#B88F36] to-[#D4B05F] hover:from-[#A17B2B] hover:to-[#C9A14A] text-[#051B14] font-bold text-xs sm:text-sm px-4 py-2 transition shadow-md"
            >
              <span>{isAr ? slide.ctaAr : slide.ctaEn}</span>
              {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-3 self-end">
          <div className="flex items-center gap-1.5">
            {SLIDES.map((s, i) => (
              <button
                key={s.id}
                type="button"
                aria-label={s.id}
                onClick={() => setIndex(i)}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  i === index ? 'w-6 bg-[#E6C574]' : 'w-1.5 bg-white/35 hover:bg-white/60'
                }`}
              />
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)}
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 backdrop-blur-xs flex items-center justify-center cursor-pointer transition"
              aria-label="Previous"
            >
              {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev + 1) % SLIDES.length)}
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 backdrop-blur-xs flex items-center justify-center cursor-pointer transition"
              aria-label="Next"
            >
              {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
