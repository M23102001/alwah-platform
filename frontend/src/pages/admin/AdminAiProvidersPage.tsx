import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Download,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import { useToast } from '../../hooks/useToast';
import { ApiError } from '../../services/api';
import {
  aiPlatformApi,
  type AiProvider,
  type DiscoveredModelPreview,
  type ProviderInput,
  type ProviderProtocol,
  type ProviderTestResult,
} from '../../services/aiPlatform.api';
import { AiAdminTabs } from './ai/AiAdminTabs';

const PROTOCOLS: Array<{ value: ProviderProtocol; label: string; hintAr: string; hintEn: string }> = [
  { value: 'openai', label: 'OpenAI-compatible', hintAr: 'OpenAI، OpenRouter، Groq، Together، DeepSeek، Ollama', hintEn: 'OpenAI, OpenRouter, Groq, Together, DeepSeek, Ollama' },
  { value: 'anthropic', label: 'Anthropic', hintAr: 'واجهة Messages في Claude', hintEn: 'Claude Messages API' },
  { value: 'gemini', label: 'Google Gemini', hintAr: 'واجهة generateContent', hintEn: 'generateContent API' },
  { value: 'custom', label: 'Custom', hintAr: 'حدّد مسارات المحادثة والنماذج يدويًا', hintEn: 'Provide chat and models endpoints manually' },
];

interface ProviderFormState {
  id: number | null;
  name: string;
  protocol: ProviderProtocol;
  baseUrl: string;
  apiKey: string;
  description: string;
  providerType: 'cloud' | 'local' | 'gateway' | 'custom';
  status: 'active' | 'disabled';
  isDefault: boolean;
  timeoutMs: string;
  maxRetries: string;
  chatPath: string;
  modelsPath: string;
  organizationId: string;
  projectId: string;
}

const EMPTY_FORM: ProviderFormState = {
  id: null,
  name: '',
  protocol: 'openai',
  baseUrl: '',
  apiKey: '',
  description: '',
  providerType: 'cloud',
  status: 'active',
  isDefault: false,
  timeoutMs: '45000',
  maxRetries: '2',
  chatPath: '',
  modelsPath: '',
  organizationId: '',
  projectId: '',
};

function statusMeta(status: string, isAr: boolean) {
  switch (status) {
    case 'active':
      return { label: isAr ? 'متصل' : 'Active', variant: 'emerald' as const, dot: 'bg-emerald-500' };
    case 'disabled':
      return { label: isAr ? 'متوقف' : 'Disabled', variant: 'slate' as const, dot: 'bg-slate-400' };
    case 'auth_failed':
      return { label: isAr ? 'المفتاح مرفوض' : 'Key rejected', variant: 'red' as const, dot: 'bg-rose-500' };
    case 'rate_limited':
      return { label: isAr ? 'تجاوز الحد' : 'Rate limited', variant: 'gold' as const, dot: 'bg-amber-500' };
    default:
      return { label: isAr ? 'غير متاح' : 'Unavailable', variant: 'gold' as const, dot: 'bg-amber-500' };
  }
}

function formatWhen(value: string | null, isAr: boolean): string {
  if (!value) return isAr ? 'لم يُختبر بعد' : 'Never tested';
  const date = new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);
  if (Number.isNaN(date.getTime())) return value;
  const diff = Date.now() - date.getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return isAr ? 'الآن' : 'just now';
  if (minutes < 60) return isAr ? `قبل ${minutes} دقيقة` : `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return isAr ? `قبل ${hours} ساعة` : `${hours}h ago`;
  const days = Math.round(hours / 24);
  return isAr ? `قبل ${days} يوم` : `${days}d ago`;
}

export function AdminAiProvidersPage() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const { showToast } = useToast();

  const [providers, setProviders] = useState<AiProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [form, setForm] = useState<ProviderFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [discovery, setDiscovery] = useState<{ provider: AiProvider; models: DiscoveredModelPreview[]; source: string } | null>(null);
  const [discovering, setDiscovering] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AiProvider | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await aiPlatformApi.listProviders();
      setProviders(data.providers);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : isAr ? 'تعذّر تحميل الخدمات' : 'Could not load providers', 'error');
    } finally {
      setLoading(false);
    }
  }, [isAr, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(
    () => ({
      providers: providers.length,
      active: providers.filter((provider) => provider.status === 'active').length,
      models: providers.reduce((sum, provider) => sum + provider.modelCount, 0),
      keys: providers.filter((provider) => provider.hasKey).length,
      weakKeys: providers.filter((provider) => provider.keyWeakSource).length,
    }),
    [providers]
  );

  const openCreate = () => setForm({ ...EMPTY_FORM });

  const openEdit = (provider: AiProvider) =>
    setForm({
      id: provider.id,
      name: provider.name,
      protocol: provider.protocol,
      baseUrl: provider.baseUrl,
      apiKey: '',
      description: provider.description,
      providerType: (provider.providerType as ProviderFormState['providerType']) ?? 'cloud',
      status: provider.status === 'disabled' ? 'disabled' : 'active',
      isDefault: provider.isDefault,
      timeoutMs: String(provider.timeoutMs),
      maxRetries: String(provider.maxRetries),
      chatPath: provider.endpoints.chat ?? '',
      modelsPath: provider.endpoints.models ?? '',
      organizationId: provider.organizationId ?? '',
      projectId: provider.projectId ?? '',
    });

  const submitForm = async () => {
    if (!form) return;
    if (!form.name.trim() || !form.baseUrl.trim()) {
      showToast(isAr ? 'الاسم وعنوان الخدمة مطلوبان' : 'Name and base URL are required', 'error');
      return;
    }
    if (!form.id && !form.apiKey.trim()) {
      showToast(isAr ? 'أدخل مفتاح الخدمة' : 'Enter the provider API key', 'error');
      return;
    }
    setSaving(true);
    const endpoints: Record<string, string> = {};
    if (form.chatPath.trim()) endpoints.chat = form.chatPath.trim();
    if (form.modelsPath.trim()) endpoints.models = form.modelsPath.trim();

    const payload: ProviderInput = {
      name: form.name.trim(),
      protocol: form.protocol,
      baseUrl: form.baseUrl.trim(),
      description: form.description.trim() || undefined,
      providerType: form.providerType,
      status: form.status,
      isDefault: form.isDefault,
      timeoutMs: Number(form.timeoutMs) || 45000,
      maxRetries: Number(form.maxRetries) || 0,
      endpoints: Object.keys(endpoints).length > 0 ? endpoints : undefined,
      organizationId: form.organizationId.trim() || undefined,
      projectId: form.projectId.trim() || undefined,
    };
    if (form.apiKey.trim()) payload.apiKey = form.apiKey.trim();

    try {
      if (form.id) {
        await aiPlatformApi.updateProvider(form.id, payload);
        showToast(isAr ? 'تم تحديث الخدمة' : 'Provider updated');
      } else {
        await aiPlatformApi.createProvider(payload);
        showToast(isAr ? 'تمت إضافة الخدمة' : 'Provider added');
      }
      setForm(null);
      await load();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : isAr ? 'تعذّر الحفظ' : 'Could not save', 'error');
    } finally {
      setSaving(false);
    }
  };

  const runTest = async (provider: AiProvider) => {
    setBusyId(provider.id);
    try {
      const { result } = await aiPlatformApi.testProvider(provider.id);
      applyTestResult(result);
      await load();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : isAr ? 'فشل الاختبار' : 'Test failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const applyTestResult = (result: ProviderTestResult) => {
    if (result.ok) {
      showToast(
        isAr
          ? `الاتصال ناجح · ${result.modelCount ?? 0} نموذجًا · ${result.latencyMs}ms`
          : `Connection OK · ${result.modelCount ?? 0} models · ${result.latencyMs}ms`
      );
    } else {
      showToast(isAr ? `فشل الاتصال: ${result.error ?? ''}` : `Connection failed: ${result.error ?? ''}`, 'error');
    }
  };

  const runDiscovery = async (provider: AiProvider) => {
    setDiscovering(true);
    try {
      const data = await aiPlatformApi.discoverModels(provider.id);
      setDiscovery({ provider, models: data.models, source: data.source });
      if (data.models.length === 0) {
        showToast(isAr ? 'لم تُرجع الخدمة أي نموذج' : 'The provider returned no models', 'error');
      }
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : isAr ? 'تعذّر جلب النماذج' : 'Discovery failed', 'error');
    } finally {
      setDiscovering(false);
    }
  };

  const confirmSync = async () => {
    if (!discovery) return;
    setDiscovering(true);
    try {
      const result = await aiPlatformApi.syncModels(discovery.provider.id);
      showToast(
        isAr
          ? `تمت المزامنة: ${result.added} جديد، ${result.updated} محدّث`
          : `Synced: ${result.added} added, ${result.updated} updated`
      );
      setDiscovery(null);
      await load();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : isAr ? 'تعذّرت المزامنة' : 'Sync failed', 'error');
    } finally {
      setDiscovering(false);
    }
  };

  const removeProvider = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      await aiPlatformApi.deleteProvider(deleteTarget.id);
      showToast(isAr ? 'تم حذف الخدمة' : 'Provider deleted');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : isAr ? 'تعذّر الحذف' : 'Delete failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const resetHealth = async (provider: AiProvider) => {
    setBusyId(provider.id);
    try {
      await aiPlatformApi.resetProviderHealth(provider.id);
      showToast(isAr ? 'تمت إعادة تعيين قاطع الدائرة' : 'Circuit breaker reset');
      await load();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : isAr ? 'تعذّرت إعادة التعيين' : 'Reset failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-5 pb-16">
        <header className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-2 text-xl font-bold text-[#0F1B17] dark:text-[#F3F1EA] sm:text-2xl">
                <Server className="h-5 w-5 text-[#065F46] dark:text-[#C9A14A]" />
                {isAr ? 'خدمات الذكاء الاصطناعي' : 'AI providers'}
              </h1>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#5E6D67] dark:text-[#8FA39B] sm:text-sm">
                {isAr
                  ? 'أضف أي خدمة متوافقة مع OpenAI أو Anthropic أو Gemini، واختبر الاتصال، واكتشف النماذج المتاحة فعليًا مع تصنيف المجاني والمدفوع.'
                  : 'Connect any OpenAI-, Anthropic- or Gemini-compatible service, test the connection, and discover the real model catalogue with free/paid classification.'}
              </p>
            </div>
            <Button onClick={openCreate} className="shrink-0">
              <Plus className="h-4 w-4" />
              {isAr ? 'إضافة خدمة' : 'Add provider'}
            </Button>
          </div>
          <AiAdminTabs />
        </header>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: isAr ? 'الخدمات' : 'Providers', value: totals.providers },
            { label: isAr ? 'متصل الآن' : 'Active', value: totals.active },
            { label: isAr ? 'النماذج المكتشفة' : 'Discovered models', value: totals.models },
            { label: isAr ? 'مفاتيح محفوظة' : 'Stored keys', value: totals.keys },
          ].map((item) => (
            <Card key={item.label} className="p-3.5">
              <p className="text-[11px] font-medium text-[#5E6D67] dark:text-[#8FA39B]">{item.label}</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#0F1B17] dark:text-[#F3F1EA]">{item.value}</p>
            </Card>
          ))}
        </div>

        {totals.weakKeys > 0 && (
          <div className="flex items-start gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {isAr
                ? 'مفاتيح الخدمات مشفّرة بمفتاح مشتق من JWT_SECRET. اضبط AI_SECRET_KEY (64 حرفًا سداسيًا) في بيئة الخادم لتشفير أقوى.'
                : 'Provider keys are encrypted with a key derived from JWT_SECRET. Set AI_SECRET_KEY (64 hex chars) on the server for stronger encryption.'}
            </span>
          </div>
        )}

        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {[0, 1, 2, 3].map((index) => (
              <Skeleton key={index} className="h-44" />
            ))}
          </div>
        ) : providers.length === 0 ? (
          <Card className="p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#065F46]/10 text-[#065F46] dark:bg-emerald-400/10 dark:text-emerald-300">
              <Sparkles className="h-6 w-6" />
            </div>
            <h2 className="mt-3 text-base font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
              {isAr ? 'لا توجد خدمات بعد' : 'No providers yet'}
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#5E6D67] dark:text-[#8FA39B]">
              {isAr
                ? 'ابدأ بخدمة مجانية مثل Google AI Studio أو OpenRouter، ثم اكتشف النماذج وميّز المجاني عن المدفوع.'
                : 'Start with a free service such as Google AI Studio or OpenRouter, then discover models and separate free from paid.'}
            </p>
            <Button onClick={openCreate} className="mt-4">
              <Plus className="h-4 w-4" />
              {isAr ? 'إضافة أول خدمة' : 'Add the first provider'}
            </Button>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {providers.map((provider) => {
              const meta = statusMeta(provider.status, isAr);
              const busy = busyId === provider.id;
              return (
                <Card key={provider.id} className="flex flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${meta.dot}`} aria-hidden />
                        <h3 className="truncate text-sm font-bold text-[#0F1B17] dark:text-[#F3F1EA]">{provider.name}</h3>
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                        {provider.isDefault && <Badge variant="gold">{isAr ? 'افتراضي' : 'Default'}</Badge>}
                      </div>
                      <p dir="ltr" className="mt-1 truncate text-[11px] text-[#5E6D67] dark:text-[#8FA39B]">
                        {provider.baseUrl}
                      </p>
                    </div>
                    <Badge variant="blue">{provider.protocol}</Badge>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-black/[0.03] p-2.5 text-center dark:bg-white/[0.04]">
                    <div>
                      <p className="text-[10px] text-[#5E6D67] dark:text-[#8FA39B]">{isAr ? 'النماذج' : 'Models'}</p>
                      <p className="text-sm font-bold tabular-nums text-[#0F1B17] dark:text-[#F3F1EA]">{provider.modelCount}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#5E6D67] dark:text-[#8FA39B]">{isAr ? 'مفعّل' : 'Enabled'}</p>
                      <p className="text-sm font-bold tabular-nums text-[#0F1B17] dark:text-[#F3F1EA]">{provider.enabledModelCount}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#5E6D67] dark:text-[#8FA39B]">{isAr ? 'الاستجابة' : 'Latency'}</p>
                      <p className="text-sm font-bold tabular-nums text-[#0F1B17] dark:text-[#F3F1EA]">
                        {provider.lastTestLatencyMs ? `${provider.lastTestLatencyMs}ms` : '—'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5E6D67] dark:text-[#8FA39B]">
                    <span className="inline-flex items-center gap-1">
                      <KeyRound className="h-3.5 w-3.5" />
                      {provider.hasKey ? `•••• ${provider.keyFingerprint ?? ''}` : isAr ? 'بلا مفتاح' : 'No key'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      {provider.lastTestOk === true ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      ) : provider.lastTestOk === false ? (
                        <XCircle className="h-3.5 w-3.5 text-rose-500" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      )}
                      {formatWhen(provider.lastTestAt, isAr)}
                    </span>
                  </div>

                  {provider.lastTestError && (
                    <p className="rounded-lg bg-rose-500/10 px-2.5 py-1.5 text-[11px] leading-relaxed text-rose-700 dark:text-rose-300">
                      {provider.lastTestError}
                    </p>
                  )}

                  <div className="mt-auto flex flex-wrap gap-1.5">
                    <Button size="sm" variant="secondary" onClick={() => void runTest(provider)} disabled={busy}>
                      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
                      {isAr ? 'اختبار' : 'Test'}
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => void runDiscovery(provider)} disabled={discovering || busy}>
                      <Download className="h-3.5 w-3.5" />
                      {isAr ? 'اكتشاف' : 'Discover'}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => openEdit(provider)}>
                      <Pencil className="h-3.5 w-3.5" />
                      {isAr ? 'تعديل' : 'Edit'}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => void resetHealth(provider)} disabled={busy}>
                      <RefreshCw className="h-3.5 w-3.5" />
                      {isAr ? 'تصفير' : 'Reset'}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                      onClick={() => setDeleteTarget(provider)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {form && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-black/10 bg-white p-5 shadow-2xl dark:border-emerald-200/12 dark:bg-[#0B1713] sm:rounded-3xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
                {form.id ? (isAr ? 'تعديل الخدمة' : 'Edit provider') : isAr ? 'إضافة خدمة' : 'Add provider'}
              </h2>
              <button type="button" onClick={() => setForm(null)} aria-label={isAr ? 'إغلاق' : 'Close'} className="rounded-lg p-1.5 hover:bg-black/5 dark:hover:bg-white/5">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label={isAr ? 'اسم الخدمة' : 'Provider name'}
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder={isAr ? 'مثال: OpenRouter' : 'e.g. OpenRouter'}
              />
              <Select
                label={isAr ? 'البروتوكول' : 'Protocol'}
                value={form.protocol}
                onChange={(event) => setForm({ ...form, protocol: event.target.value as ProviderProtocol })}
              >
                {PROTOCOLS.map((protocol) => (
                  <option key={protocol.value} value={protocol.value}>
                    {protocol.label}
                  </option>
                ))}
              </Select>
              <div className="sm:col-span-2">
                <Input
                  label={isAr ? 'عنوان الخدمة (Base URL)' : 'Base URL'}
                  dir="ltr"
                  value={form.baseUrl}
                  onChange={(event) => setForm({ ...form, baseUrl: event.target.value })}
                  placeholder="https://api.openai.com/v1"
                />
                <p className="mt-1 text-[11px] text-[#5E6D67] dark:text-[#8FA39B]">
                  {PROTOCOLS.find((protocol) => protocol.value === form.protocol)?.[isAr ? 'hintAr' : 'hintEn']}
                </p>
              </div>
              <div className="sm:col-span-2">
                <Input
                  label={isAr ? 'مفتاح الخدمة (API key)' : 'API key'}
                  type="password"
                  dir="ltr"
                  value={form.apiKey}
                  onChange={(event) => setForm({ ...form, apiKey: event.target.value })}
                  placeholder={form.id ? (isAr ? 'اتركه فارغًا للإبقاء على المفتاح الحالي' : 'Leave empty to keep the current key') : 'sk-...'}
                />
                <p className="mt-1 flex items-center gap-1 text-[11px] text-[#5E6D67] dark:text-[#8FA39B]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {isAr ? 'يُشفّر المفتاح قبل حفظه ولا يُعرض مرة أخرى.' : 'Encrypted before storage and never shown again.'}
                </p>
              </div>
              <Input
                label={isAr ? 'وصف مختصر' : 'Short description'}
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
              <Select
                label={isAr ? 'نوع الخدمة' : 'Provider type'}
                value={form.providerType}
                onChange={(event) => setForm({ ...form, providerType: event.target.value as ProviderFormState['providerType'] })}
              >
                <option value="cloud">{isAr ? 'سحابية' : 'Cloud'}</option>
                <option value="local">{isAr ? 'محلية' : 'Local'}</option>
                <option value="gateway">{isAr ? 'بوابة' : 'Gateway'}</option>
                <option value="custom">{isAr ? 'مخصصة' : 'Custom'}</option>
              </Select>
              <Input
                label={isAr ? 'مهلة الطلب (ms)' : 'Timeout (ms)'}
                type="number"
                dir="ltr"
                value={form.timeoutMs}
                onChange={(event) => setForm({ ...form, timeoutMs: event.target.value })}
              />
              <Input
                label={isAr ? 'عدد المحاولات' : 'Max retries'}
                type="number"
                dir="ltr"
                value={form.maxRetries}
                onChange={(event) => setForm({ ...form, maxRetries: event.target.value })}
              />
              <Input
                label={isAr ? 'مسار المحادثة (اختياري)' : 'Chat path (optional)'}
                dir="ltr"
                value={form.chatPath}
                onChange={(event) => setForm({ ...form, chatPath: event.target.value })}
                placeholder="/chat/completions"
              />
              <Input
                label={isAr ? 'مسار النماذج (اختياري)' : 'Models path (optional)'}
                dir="ltr"
                value={form.modelsPath}
                onChange={(event) => setForm({ ...form, modelsPath: event.target.value })}
                placeholder="/models"
              />
              <Select
                label={isAr ? 'الحالة' : 'Status'}
                value={form.status}
                onChange={(event) => setForm({ ...form, status: event.target.value as 'active' | 'disabled' })}
              >
                <option value="active">{isAr ? 'مفعّلة' : 'Active'}</option>
                <option value="disabled">{isAr ? 'موقوفة' : 'Disabled'}</option>
              </Select>
              <label className="flex items-center gap-2 self-end rounded-xl border border-black/10 px-3 py-2.5 text-xs font-medium dark:border-emerald-200/12">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(event) => setForm({ ...form, isDefault: event.target.checked })}
                  className="h-4 w-4 accent-[#065F46]"
                />
                {isAr ? 'الخدمة الافتراضية' : 'Default provider'}
              </label>
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setForm(null)} disabled={saving}>
                {isAr ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button onClick={() => void submitForm()} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                {isAr ? 'حفظ' : 'Save'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {discovery && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-black/10 bg-white p-5 dark:border-emerald-200/12 dark:bg-[#0B1713] sm:rounded-3xl">
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
                {isAr ? `نماذج ${discovery.provider.name}` : `${discovery.provider.name} models`}
              </h2>
              <button type="button" onClick={() => setDiscovery(null)} aria-label={isAr ? 'إغلاق' : 'Close'} className="rounded-lg p-1.5 hover:bg-black/5 dark:hover:bg-white/5">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mb-3 text-[11px] text-[#5E6D67] dark:text-[#8FA39B]">
              {isAr
                ? `${discovery.models.length} نموذجًا · ${discovery.models.filter((model) => model.isNew).length} جديد · المصدر: ${discovery.source}`
                : `${discovery.models.length} models · ${discovery.models.filter((model) => model.isNew).length} new · source: ${discovery.source}`}
            </p>
            <div className="max-h-[45vh] space-y-1.5 overflow-y-auto pr-1">
              {discovery.models.map((model) => (
                <div
                  key={model.modelId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-black/8 px-3 py-2 text-xs dark:border-emerald-200/10"
                >
                  <div className="min-w-0">
                    <p dir="ltr" className="truncate font-semibold text-[#0F1B17] dark:text-[#F3F1EA]">
                      {model.modelId}
                    </p>
                    <p className="text-[10px] text-[#5E6D67] dark:text-[#8FA39B]">
                      {model.contextWindow ? `${Math.round(model.contextWindow / 1000)}k ctx` : '—'}
                      {model.isNew ? (isAr ? ' · جديد' : ' · new') : ''}
                    </p>
                  </div>
                  <Badge
                    variant={
                      model.priceStatus === 'free'
                        ? 'emerald'
                        : model.priceStatus === 'unknown'
                          ? 'slate'
                          : model.priceStatus.startsWith('free')
                            ? 'blue'
                            : 'gold'
                    }
                  >
                    {model.priceStatusLabel}
                  </Badge>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDiscovery(null)} disabled={discovering}>
                {isAr ? 'إغلاق' : 'Close'}
              </Button>
              <Button onClick={() => void confirmSync()} disabled={discovering}>
                {discovering ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronDown className="h-4 w-4" />}
                {isAr ? 'مزامنة الكل' : 'Sync all'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-black/10 bg-white p-5 dark:border-emerald-200/12 dark:bg-[#0B1713]">
            <h2 className="text-sm font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
              {isAr ? `حذف ${deleteTarget.name}؟` : `Delete ${deleteTarget.name}?`}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#5E6D67] dark:text-[#8FA39B]">
              {isAr
                ? `سيُحذف المفتاح و${deleteTarget.modelCount} نموذجًا مرتبطًا. لا يمكن التراجع.`
                : `The key and ${deleteTarget.modelCount} linked models will be removed. This cannot be undone.`}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                {isAr ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button variant="danger" onClick={() => void removeProvider()}>
                <Trash2 className="h-4 w-4" />
                {isAr ? 'حذف' : 'Delete'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
