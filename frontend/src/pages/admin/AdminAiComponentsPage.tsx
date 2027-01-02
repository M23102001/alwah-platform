import { useState } from 'react';
import { Layers, Sparkles } from 'lucide-react';
import { AiAdminTabs } from './ai/AiAdminTabs';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { GenUiRenderer } from '../../components/genui/GenUiRenderer';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import type { GenUiAction, GenUiNode } from '../../components/genui/types';

/**
 * Catalogue of every node the Generative UI protocol supports.
 * It renders through the same registry the assistant uses, so what is shown
 * here is exactly what a tool or the model can stream into a conversation.
 */
function buildCatalogue(isAr: boolean): Array<{ group: string; groupEn: string; nodes: GenUiNode[] }> {
  return [
    {
      group: 'مؤشرات وبيانات',
      groupEn: 'Metrics',
      nodes: [
        {
          type: 'kpi',
          items: [
            { label: isAr ? 'الطلاب النشطون' : 'Active students', value: '48', hint: isAr ? '+3 هذا الشهر' : '+3 this month' },
            { label: isAr ? 'الحلقات' : 'Classes', value: '6', tone: 'sky' },
            { label: isAr ? 'الحضور اليوم' : 'Present today', value: '41', tone: 'emerald' },
            { label: isAr ? 'متأخرات' : 'Overdue', value: '2', tone: 'rose' },
          ],
        },
        {
          type: 'bar',
          title: isAr ? 'الحضور الأسبوعي' : 'Weekly attendance',
          unit: isAr ? 'طالب' : 'students',
          data: [
            { label: isAr ? 'السبت' : 'Sat', value: 38 },
            { label: isAr ? 'الأحد' : 'Sun', value: 42 },
            { label: isAr ? 'الاثنين' : 'Mon', value: 35 },
            { label: isAr ? 'الثلاثاء' : 'Tue', value: 44 },
            { label: isAr ? 'الأربعاء' : 'Wed', value: 40, tone: 'amber' },
          ],
        },
        {
          type: 'donut',
          title: isAr ? 'توزيع الحلقات' : 'Class distribution',
          center: '6',
          data: [
            { label: isAr ? 'حلقة النور' : 'Al-Noor', value: 12 },
            { label: isAr ? 'حلقة الملك' : 'Al-Mulk', value: 9, tone: 'amber' },
            { label: isAr ? 'حلقة الفرقان' : 'Al-Furqan', value: 7, tone: 'sky' },
          ],
        },
        {
          type: 'line',
          title: isAr ? 'تطور الحفظ' : 'Memorisation trend',
          unit: isAr ? 'آية' : 'verses',
          series: [
            {
              name: isAr ? 'متوسط الطالب' : 'Average student',
              points: [
                { x: 'W1', y: 40 },
                { x: 'W2', y: 62 },
                { x: 'W3', y: 58 },
                { x: 'W4', y: 84 },
              ],
            },
          ],
        },
        {
          type: 'table',
          title: isAr ? 'أحدث التسميعات' : 'Latest recitations',
          columns: [
            { key: 'student', label: isAr ? 'الطالب' : 'Student' },
            { key: 'surah', label: isAr ? 'السورة' : 'Surah' },
            { key: 'grade', label: isAr ? 'التقدير' : 'Grade', type: 'badge' },
            { key: 'ayahs', label: isAr ? 'الآيات' : 'Verses', type: 'number', align: 'end' },
          ],
          rows: [
            { student: isAr ? 'يوسف أحمد' : 'Yousef Ahmed', surah: isAr ? 'الملك' : 'Al-Mulk', grade: isAr ? 'ممتاز' : 'Excellent', ayahs: 12 },
            { student: isAr ? 'مريم سالم' : 'Mariam Salem', surah: isAr ? 'الفرقان' : 'Al-Furqan', grade: isAr ? 'جيد جدًا' : 'Very good', ayahs: 9 },
            { student: isAr ? 'عبد الله ناصر' : 'Abdullah Nasser', surah: isAr ? 'يس' : 'Yasin', grade: isAr ? 'جيد' : 'Good', ayahs: 7 },
          ],
          searchable: true,
          sortable: true,
          exportable: true,
          pageSize: 5,
        },
      ],
    },
    {
      group: 'محتوى',
      groupEn: 'Content',
      nodes: [
        { type: 'heading', text: isAr ? 'مطلع سورة الملك' : 'Opening of Surah Al-Mulk', level: 3 },
        {
          type: 'text',
          text: isAr
            ? '﴿تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ﴾ — تُستحب قراءتها كل ليلة قبل النوم.'
            : '“Blessed is He in whose hand is dominion…” — recommended to be recited every night.',
        },
        {
          type: 'callout',
          tone: 'amber',
          title: isAr ? 'تنبيه' : 'Note',
          text: isAr ? 'يُستحسن مراجعة المحفوظ الجديد قبل النوم لتثبيته.' : 'Revise new memorisation before sleeping to consolidate it.',
        },
        {
          type: 'kv',
          items: [
            { label: isAr ? 'عدد الآيات' : 'Verses', value: '30' },
            { label: isAr ? 'الجزء' : 'Juz', value: '29' },
            { label: isAr ? 'الترتيب' : 'Order', value: '67' },
            { label: isAr ? 'النوع' : 'Type', value: isAr ? 'مكية' : 'Meccan' },
          ],
        },
        {
          type: 'cards',
          columns: 3,
          items: [
            {
              title: isAr ? 'تفسير' : 'Tafsir',
              text: isAr ? 'معاني الآيات وسبب النزول من مصادر معتمدة.' : 'Approved sources for meaning and context.',
              badge: isAr ? 'مكتبة' : 'Library',
              actions: [{ label: isAr ? 'ابحث' : 'Search', prompt: isAr ? 'ابحث في المكتبة عن تفسير سورة الملك' : 'Search the library for Tafsir of Al-Mulk' }],
            },
            {
              title: isAr ? 'تجويد' : 'Tajweed',
              text: isAr ? 'أحكام النون والميم والمُدود.' : 'Rules of noon, meem and elongation.',
              badge: isAr ? 'تدريب' : 'Drill',
            },
            {
              title: isAr ? 'تسميع' : 'Recitation',
              text: isAr ? 'تسجيل التسميع وتوثيق التقدير.' : 'Record recitation and log the grade.',
              badge: isAr ? 'حلقة' : 'Class',
            },
          ],
        },
        {
          type: 'code',
          lang: 'sql',
          code: 'SELECT name_ar, ayah_count\nFROM quran_surahs\nWHERE number = 67;',
        },
        { type: 'math', expression: '\\frac{2}{3} + \\sqrt{16} = \\frac{14}{3}', display: true },
      ],
    },
    {
      group: 'تفاعلي',
      groupEn: 'Interactive',
      nodes: [
        {
          type: 'carousel',
          label: isAr ? 'آيات سورة الملك' : 'Al-Mulk verses',
          items: [
            { title: isAr ? 'الملك · 1' : 'Al-Mulk · 1', text: '﴿تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ﴾', badge: '1' },
            { title: isAr ? 'الملك · 2' : 'Al-Mulk · 2', text: '﴿الَّذِي خَلَقَ الْمَوْتَ وَالْحَيَاةَ﴾', badge: '2', tone: 'sky' },
            { title: isAr ? 'الملك · 3' : 'Al-Mulk · 3', text: '﴿الَّذِي خَلَقَ سَبْعَ سَمَاوَاتٍ طِبَاقًا﴾', badge: '3', tone: 'amber' },
          ],
        },
        {
          type: 'checklist',
          id: 'catalogue-plan',
          title: isAr ? 'تتبّع إنجاز الخطة' : 'Track progress',
          items: [
            { id: 'd1', label: isAr ? 'السبت — حفظ 1–5' : 'Sat — memorise 1–5', done: true },
            { id: 'd2', label: isAr ? 'الأحد — حفظ 6–10' : 'Sun — memorise 6–10' },
            { id: 'd3', label: isAr ? 'الاثنين — حفظ 11–15' : 'Mon — memorise 11–15' },
          ],
        },
        {
          type: 'quiz',
          id: 'catalogue-quiz',
          question: isAr ? 'ما السورة التي تلي سورة الملك في المصحف؟' : 'Which Surah follows Al-Mulk in the Mushaf?',
          options: [
            { id: '66', label: isAr ? '66. التحريم' : '66. At-Tahrim' },
            { id: '68', label: isAr ? '68. القلم' : '68. Al-Qalam', correct: true },
            { id: '69', label: isAr ? '69. الحاقة' : '69. Al-Haqqah' },
          ],
          explanation: isAr ? 'ترتيب السور توقيفي: الملك 67 ثم القلم 68.' : 'Fixed order: Al-Mulk 67, then Al-Qalam 68.',
        },
        {
          type: 'flashcards',
          id: 'catalogue-flashcards',
          title: isAr ? 'بطاقات مراجعة' : 'Review cards',
          cards: [
            { front: isAr ? 'كم عدد آيات سورة الملك؟' : 'How many verses in Al-Mulk?', back: isAr ? '30 آية.' : '30 verses.' },
            { front: isAr ? 'في أي جزء تقع سورة الملك؟' : 'Which Juz is Al-Mulk in?', back: isAr ? 'الجزء 29.' : 'Juz 29.' },
          ],
        },
        {
          type: 'form',
          id: 'catalogue-form',
          title: isAr ? 'طلب تقرير طالب' : 'Request a student report',
          description: isAr ? 'يُرسل الطلب إلى الوكيل مع الحقول كاملة.' : 'The request is sent to the agent with every field.',
          fields: [
            { id: 'student', label: isAr ? 'اسم الطالب' : 'Student name', type: 'text', placeholder: 'يوسف أحمد', required: true },
            { id: 'month', label: isAr ? 'الشهر' : 'Month', type: 'date' },
            { id: 'scope', label: isAr ? 'النطاق' : 'Scope', type: 'select', options: [
              { value: 'all', label: isAr ? 'كل شيء' : 'Everything' },
              { value: 'memorisation', label: isAr ? 'الحفظ فقط' : 'Memorisation only' },
            ] },
          ],
          submitLabel: isAr ? 'اطلب التقرير' : 'Request report',
        },
        {
          type: 'actions',
          items: [
            { label: isAr ? 'الحضور اليوم' : 'Attendance today', prompt: isAr ? 'من حضر اليوم؟' : 'Who attended today?' },
            { label: isAr ? 'لوحة الأكاديمية' : 'Academy dashboard', prompt: isAr ? 'اعرض لوحة الأكاديمية' : 'Show the academy dashboard', tone: 'amber' },
            { label: isAr ? 'قائمة الطلاب' : 'Students list', prompt: isAr ? 'اعرض قائمة الطلاب' : 'List the students', tone: 'sky' },
          ],
        },
      ],
    },
    {
      group: 'تنظيم وعرض',
      groupEn: 'Layout',
      nodes: [
        {
          type: 'timeline',
          items: [
            { title: isAr ? 'تسجيل الطالب' : 'Student enrolled', date: '2026-09-01', status: 'done' },
            { title: isAr ? 'اجتياز المستوى الأول' : 'Level 1 completed', date: '2026-11-14', status: 'done' },
            { title: isAr ? 'بدء خطة الملك' : 'Al-Mulk plan started', date: '2026-12-20', status: 'current' },
            { title: isAr ? 'اختبار الإجازة' : 'Ijazah exam', status: 'todo' },
          ],
        },
        {
          type: 'progress',
          items: [
            { label: isAr ? 'الحفظ' : 'Memorisation', value: 18, max: 30, hint: '60%' },
            { label: isAr ? 'المراجعة' : 'Revision', value: 24, max: 30, hint: '80%' },
          ],
        },
        {
          type: 'flow',
          title: isAr ? 'دورة الحفظ اليومية' : 'Daily memorisation cycle',
          direction: 'horizontal',
          steps: [
            { title: isAr ? 'حفظ جديد' : 'New', tone: 'emerald' },
            { title: isAr ? 'مراجعة قريبة' : 'Near revision', tone: 'sky' },
            { title: isAr ? 'مراجعة بعيدة' : 'Far revision', tone: 'amber' },
            { title: isAr ? 'تثبيت' : 'Consolidate', tone: 'slate' },
          ],
        },
        {
          type: 'gallery',
          columns: 3,
          images: [
            { src: '/banners/banner-mushaf.jpg', alt: isAr ? 'المصحف الإلكتروني' : 'Electronic Mushaf', caption: isAr ? 'المصحف الإلكتروني' : 'Mushaf' },
            { src: '/banners/banner-ijazah.jpg', alt: isAr ? 'الإجازات' : 'Ijazat', caption: isAr ? 'الإجازات' : 'Ijazat' },
            { src: '/banners/banner-class-modal.jpg', alt: isAr ? 'الحلقات' : 'Classes', caption: isAr ? 'الحلقات' : 'Classes' },
          ],
        },
        {
          type: 'file',
          name: isAr ? 'لوحة-المصحف-الإلكتروني.jpg' : 'mushaf-banner.jpg',
          kind: 'image',
          size: '312 KB',
          href: '/banners/banner-mushaf.jpg',
        },
        {
          type: 'tabs',
          tabs: [
            { label: isAr ? 'ملخص' : 'Summary', blocks: [{ type: 'text', text: isAr ? 'ثلاث حلقات نشطة هذا الشهر.' : 'Three active classes this month.' }] },
            { label: isAr ? 'تفاصيل' : 'Details', blocks: [{ type: 'kv', items: [{ label: isAr ? 'المعلمون' : 'Teachers', value: '5' }] }] },
          ],
        },
      ],
    },
  ];
}

export function AdminAiComponentsPage() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const [lastAction, setLastAction] = useState<string>('');
  const groups = buildCatalogue(isAr);

  const handleAction = (action: GenUiAction) => {
    setLastAction(
      action.kind === 'prompt'
        ? `${isAr ? 'إجراء' : 'Action'}: ${action.prompt}`
        : `${isAr ? 'حالة' : 'State'} · ${action.nodeType}: ${JSON.stringify(action.payload)}`
    );
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <header className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#9A7220] dark:text-[#E6C574]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#C9A14A]" />
            {isAr ? 'مختبر الواجهة التوليدية' : 'Generative UI lab'}
          </div>
          <h1 className="text-xl font-bold text-[#0F1B17] dark:text-[#F3F1EA] sm:text-2xl">
            {isAr ? 'معرض مكونات المساعد الذكي' : 'Assistant component catalogue'}
          </h1>
          <p className="max-w-2xl text-xs text-[#5E6D67] dark:text-[#8FA39B] sm:text-sm">
            {isAr
              ? 'كل عقدة يدعمها بروتوكول الواجهة التوليدية، تُعرض عبر نفس السجل الذي يستخدمه الوكيل. تفاعل مع أي عنصر لترى الإجراء العائد.'
              : 'Every node the Generative UI protocol supports, rendered through the same registry the agent uses. Interact to see the action returned.'}
          </p>
        </header>

        <AiAdminTabs />

        {lastAction && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] font-bold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span className="break-all">{lastAction}</span>
          </div>
        )}

        {groups.map((group) => (
          <section key={group.groupEn} className="space-y-3">
            <h2 className="flex items-center gap-2 text-[13px] font-extrabold text-[#064E3B] dark:text-[#E6C574]">
              <Layers className="h-3.5 w-3.5" />
              {isAr ? group.group : group.groupEn}
            </h2>
            <div className="space-y-3 rounded-2xl border border-black/6 bg-white/70 p-3 dark:border-emerald-200/10 dark:bg-white/[0.03]">
              <GenUiRenderer blocks={group.nodes} onAction={handleAction} isAr={isAr} />
            </div>
          </section>
        ))}
      </div>
    </DashboardLayout>
  );
}
