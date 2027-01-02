import { useEffect, useState } from 'react';
import {
  BookMarked,
  Bot,
  CheckCircle2,
  Download,
  FilePlus2,
  History,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, Input, Select } from '../../components/ui';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import { AiAdminTabs } from './ai/AiAdminTabs';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiRequest } from '../../services/api';

interface SourceItem {
  id: number;
  title: string;
  author: string;
  category: string;
  edition_info: string;
  is_approved: number;
  is_favorite: number;
  content_summary: string;
}

interface EntryItem {
  id: number;
  source_id: number | null;
  entry_type: string;
  surah_number: number | null;
  ayah_from: number | null;
  ayah_to: number | null;
  title: string;
  content: string;
  chain_or_grade: string;
  source_title: string | null;
}

interface MethodItem {
  id: number;
  slug: string;
  name_ar: string;
  name_en: string;
  description_ar: string;
  prompt_instructions: string;
  is_active: number;
}

interface LogItem {
  id: number;
  user_name: string;
  user_role: string;
  mode: string;
  user_message: string;
  bot_reply: string;
  cited_sources: string;
  admin_rating: number | null;
  admin_review_note: string;
  created_at: string;
}

interface AuditItem {
  id: number;
  user_name: string;
  user_role: string;
  action: string;
  target_type: string;
  details: string;
  created_at: string;
}

export function AdminBotControlPage() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';

  const [tab, setTab] = useState<'sources' | 'entries' | 'methods' | 'logs' | 'audit'>('sources');
  const [sources, setSources] = useState<SourceItem[]>([]);
  const [entries, setEntries] = useState<EntryItem[]>([]);
  const [methods, setMethods] = useState<MethodItem[]>([]);
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [audits, setAudits] = useState<AuditItem[]>([]);

  // New source form
  const [srcTitle, setSrcTitle] = useState('');
  const [srcAuthor, setSrcAuthor] = useState('');
  const [srcCategory, setSrcCategory] = useState('tafsir');
  const [srcEdition, setSrcEdition] = useState('');
  const [srcSummary, setSrcSummary] = useState('');

  // New entry form
  const [entSourceId, setEntSourceId] = useState('');
  const [entType, setEntType] = useState('tafsir');
  const [entSurah, setEntSurah] = useState('');
  const [entAyahFrom, setEntAyahFrom] = useState('');
  const [entAyahTo, setEntAyahTo] = useState('');
  const [entTitle, setEntTitle] = useState('');
  const [entContent, setEntContent] = useState('');
  const [entGrade, setEntGrade] = useState('');

  const loadAll = () => {
    apiRequest<{ sources: SourceItem[] }>('/api/ai-admin/sources').then((r) => setSources(r.sources));
    apiRequest<{ entries: EntryItem[] }>('/api/ai-admin/entries').then((r) => setEntries(r.entries));
    apiRequest<{ methods: MethodItem[] }>('/api/ai-admin/methods').then((r) => setMethods(r.methods));
    apiRequest<{ logs: LogItem[] }>('/api/ai-admin/logs').then((r) => setLogs(r.logs));
    apiRequest<{ logs: AuditItem[] }>('/api/portal/audit-logs').then((r) => setAudits(r.logs)).catch(() => {});
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/ai-admin/sources', {
      method: 'POST',
      body: JSON.stringify({
        title: srcTitle,
        author: srcAuthor,
        category: srcCategory,
        edition_info: srcEdition,
        content_summary: srcSummary,
        is_approved: true,
      }),
    });
    setSrcTitle('');
    setSrcAuthor('');
    setSrcEdition('');
    setSrcSummary('');
    loadAll();
  };

  const toggleSourceApproval = async (s: SourceItem) => {
    await apiRequest(`/api/ai-admin/sources/${s.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_approved: s.is_approved === 0 }),
    });
    loadAll();
  };

  const handleAddEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/api/ai-admin/entries', {
      method: 'POST',
      body: JSON.stringify({
        source_id: entSourceId ? Number(entSourceId) : null,
        entry_type: entType,
        surah_number: entSurah ? Number(entSurah) : null,
        ayah_from: entAyahFrom ? Number(entAyahFrom) : null,
        ayah_to: entAyahTo ? Number(entAyahTo) : null,
        title: entTitle,
        content: entContent,
        chain_or_grade: entGrade,
      }),
    });
    setEntTitle('');
    setEntContent('');
    setEntGrade('');
    loadAll();
  };

  const handleDeleteEntry = async (id: number) => {
    await apiRequest(`/api/ai-admin/entries/${id}`, { method: 'DELETE' });
    loadAll();
  };

  const handleToggleMethod = async (m: MethodItem) => {
    await apiRequest(`/api/ai-admin/methods/${m.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: m.is_active === 0 }),
    });
    loadAll();
  };

  const handleUpdateMethodPrompt = async (m: MethodItem, prompt_instructions: string) => {
    await apiRequest(`/api/ai-admin/methods/${m.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ prompt_instructions }),
    });
    loadAll();
  };

  const handleRateLog = async (id: number, rating: number, note: string) => {
    await apiRequest(`/api/ai-admin/logs/${id}/review`, {
      method: 'PATCH',
      body: JSON.stringify({ admin_rating: rating, admin_review_note: note }),
    });
    loadAll();
  };

  const handleDownloadBackup = async () => {
    const data = await apiRequest<Record<string, unknown>>('/api/portal/backup');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alwah-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <AiAdminTabs />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Bot className="w-6 h-6 text-[#065F46] dark:text-amber-400" />
              <span>{isAr ? 'لوحة إدارة البوت العلمي وقاعدة المعرفة' : 'AI Bot & Knowledge Control Panel'}</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {isAr
                ? 'اعتماد كتب التفسير والهدايات وأسباب النزول، وتحديث طرق الحفظ، ومراجعة إجابات البوت وتقييم جودتها'
                : 'Manage approved Tafsir sources, Hidayat, Asbab al-Nuzul, memorization methods, and bot answer quality'}
            </p>
          </div>
          <Button variant="secondary" onClick={handleDownloadBackup}>
            <Download className="w-4 h-4" />
            <span>{isAr ? 'نسخة احتياطية JSON' : 'Export Backup'}</span>
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'sources', ar: 'المصادر والتفاسير', icon: BookMarked },
              { id: 'entries', ar: 'الهدايات وأسباب النزول والمتشابهات', icon: FilePlus2 },
              { id: 'methods', ar: 'طرق الحفظ الذكي', icon: Sparkles },
              { id: 'logs', ar: 'مراجعة إجابات البوت', icon: Star },
              { id: 'audit', ar: 'سجل التدقيق الأمني', icon: History },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition ${
                  tab === t.id
                    ? 'bg-[#065F46] text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.ar}</span>
              </button>
            );
          })}
        </div>

        {tab === 'sources' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <Card className="p-5 space-y-3 lg:sticky lg:top-24 lg:self-start">
              <h2 className="font-extrabold text-base">إضافة كتاب أو مرجع معتمد</h2>
              <form onSubmit={handleAddSource} className="space-y-3">
                <Input label="اسم الكتاب / المرجع" value={srcTitle} onChange={(e) => setSrcTitle(e.target.value)} required />
                <Input label="المؤلف" value={srcAuthor} onChange={(e) => setSrcAuthor(e.target.value)} />
                <Select label="التصنيف" value={srcCategory} onChange={(e) => setSrcCategory(e.target.value)}>
                  <option value="tafsir">تفسير</option>
                  <option value="hidayat">هدايات قرآنية</option>
                  <option value="asbab_alnuzul">أسباب النزول</option>
                  <option value="tajweed">تجويد وقراءات</option>
                  <option value="hadith">متون حديث وشروح</option>
                  <option value="mutashabihat">متشابهات القرآن</option>
                </Select>
                <Input label="بيانات الطبعة / الحقوق" value={srcEdition} onChange={(e) => setSrcEdition(e.target.value)} />
                <Input label="ملخص المنهج" value={srcSummary} onChange={(e) => setSrcSummary(e.target.value)} />
                <Button type="submit" className="w-full">إضافة واعتماد المرجع</Button>
              </form>
            </Card>

            <div className="lg:col-span-2 space-y-3">
              {sources.map((s) => (
                <Card key={s.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1 max-w-xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-sm text-slate-900 dark:text-white">{s.title}</span>
                      <Badge variant={s.is_approved ? 'emerald' : 'red'}>
                        {s.is_approved ? 'معتمد للبوت' : 'موقوف'}
                      </Badge>
                      <Badge variant="gold">{s.category}</Badge>
                    </div>
                    <div className="text-xs text-slate-500">{s.author} {s.edition_info ? `• ${s.edition_info}` : ''}</div>
                    {s.content_summary && <p className="text-xs text-slate-600 dark:text-slate-300">{s.content_summary}</p>}
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => toggleSourceApproval(s)}>
                    <ShieldCheck className="w-4 h-4" />
                    <span>{s.is_approved ? 'إيقاف الاعتماد' : 'اعتماد'}</span>
                  </Button>
                </Card>
              ))}
            </div>
          </div>
        )}

        {tab === 'entries' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <Card className="p-5 space-y-3 lg:sticky lg:top-24 lg:self-start">
              <h2 className="font-extrabold text-base">إضافة مقتطف علمي لقاعدة المعرفة (RAG)</h2>
              <form onSubmit={handleAddEntry} className="space-y-3">
                <Select label="النوع" value={entType} onChange={(e) => setEntType(e.target.value)}>
                  <option value="tafsir">تفسير آية</option>
                  <option value="hidayat">هدايات قرآنية</option>
                  <option value="asbab_alnuzul">سبب نزول موثق</option>
                  <option value="mutashabihat">متشابهات لفظية</option>
                </Select>
                <Select label="المرجع المعتمد" value={entSourceId} onChange={(e) => setEntSourceId(e.target.value)}>
                  <option value="">اختر المرجع...</option>
                  {sources.map((s) => (
                    <option key={s.id} value={s.id}>{s.title}</option>
                  ))}
                </Select>
                <div className="grid grid-cols-3 gap-2">
                  <Input label="رقم السورة" type="number" value={entSurah} onChange={(e) => setEntSurah(e.target.value)} />
                  <Input label="من آية" type="number" value={entAyahFrom} onChange={(e) => setEntAyahFrom(e.target.value)} />
                  <Input label="إلى آية" type="number" value={entAyahTo} onChange={(e) => setEntAyahTo(e.target.value)} />
                </div>
                <Input label="العنوان / الكلمات المفتاحية" value={entTitle} onChange={(e) => setEntTitle(e.target.value)} required />
                <Input label="درجة الرواية / التوثيق (اختياري)" value={entGrade} onChange={(e) => setEntGrade(e.target.value)} />
                <textarea
                  rows={4}
                  required
                  value={entContent}
                  onChange={(e) => setEntContent(e.target.value)}
                  placeholder="النص العلمي الموثق..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-xs"
                />
                <Button type="submit" className="w-full">حفظ في قاعدة المعرفة</Button>
              </form>
            </Card>

            <div className="lg:col-span-2 space-y-3">
              {entries.length === 0 ? (
                <Card className="p-8 text-center text-sm text-slate-500">لا توجد مقتطفات مضافة بعد.</Card>
              ) : (
                entries.map((e) => (
                  <Card key={e.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-sm">{e.title}</span>
                          <Badge variant="gold">{e.entry_type}</Badge>
                          {e.surah_number && <Badge variant="emerald">سورة {e.surah_number}</Badge>}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {e.source_title ?? 'مرجع عام'} {e.chain_or_grade ? `• ${e.chain_or_grade}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(e.id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{e.content}</p>
                  </Card>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'methods' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {methods.map((m) => (
              <Card key={m.id} className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">{m.name_ar}</h3>
                    <p className="text-xs text-slate-500">{m.description_ar}</p>
                  </div>
                  <Button size="sm" variant={m.is_active ? 'primary' : 'secondary'} onClick={() => handleToggleMethod(m)}>
                    {m.is_active ? 'مفعّلة' : 'معطّلة'}
                  </Button>
                </div>
                <textarea
                  rows={2}
                  defaultValue={m.prompt_instructions}
                  onBlur={(e) => {
                    if (e.target.value !== m.prompt_instructions) {
                      handleUpdateMethodPrompt(m, e.target.value);
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-2.5 text-xs"
                />
                <div className="text-[11px] text-slate-400">يتم الحفظ تلقائياً عند الخروج من الحقل</div>
              </Card>
            ))}
          </div>
        )}

        {tab === 'logs' && (
          <div className="space-y-3">
            {logs.length === 0 ? (
              <Card className="p-8 text-center text-sm text-slate-500">لا توجد محادثات مسجلة للمراجعة بعد.</Card>
            ) : (
              logs.map((l) => (
                <Card key={l.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm">{l.user_name}</span>
                      <Badge variant="gold">{l.mode}</Badge>
                      {l.admin_rating && (
                        <Badge variant="emerald">
                          <CheckCircle2 className="w-3 h-3 inline me-1" />
                          تقييم: {l.admin_rating}/5
                        </Badge>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400">{l.created_at}</span>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs">
                    <strong>السؤال:</strong> {l.user_message}
                  </div>
                  <div className="rounded-xl bg-emerald-50/40 dark:bg-emerald-950/20 p-3 text-xs whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                    <strong>إجابة البوت:</strong> {l.bot_reply}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => handleRateLog(l.id, star, l.admin_review_note || 'تمت المراجعة')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                          l.admin_rating === star
                            ? 'bg-amber-400 text-slate-900 border-amber-500'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {star} ★
                      </button>
                    ))}
                  </div>
                </Card>
              ))
            )}
          </div>
        )}

        {tab === 'audit' && (
          <Card className="p-5">
            <div className="space-y-2">
              {audits.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">لا توجد عمليات مسجلة في سجل التدقيق بعد.</p>
              ) : (
                audits.map((a) => (
                  <div key={a.id} className="rounded-xl border border-slate-100 dark:border-slate-800 p-3 text-xs flex flex-wrap justify-between gap-2">
                    <div>
                      <Badge variant="gold">{a.action}</Badge>{' '}
                      <span className="font-bold">{a.user_name}</span> ({a.user_role}) — {a.details}
                    </div>
                    <span className="text-slate-400">{a.created_at}</span>
                  </div>
                ))
              )}
            </div>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
