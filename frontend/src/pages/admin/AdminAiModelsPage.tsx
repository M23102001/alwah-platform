import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Boxes,
  CheckCircle2,
  ChevronDown,
  Eye,
  Gauge,
  Image as ImageIcon,
  Loader2,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  Wrench,
  XCircle,
  Zap,
} from 'lucide-react';
import { Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { useDebounce } from '../../hooks/useDebounce';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import { useToast } from '../../hooks/useToast';
import { ApiError } from '../../services/api';
import {
  aiPlatformApi,
  type AiModel,
  type AiProvider,
  type ModelCounts,
  type ModelFilter,
  type PriceStatus,
} from '../../services/aiPlatform.api';
import { AiAdminTabs } from './ai/AiAdminTabs';

const FILTERS: Array<{ value: ModelFilter; ar: string; en: string }> = [
  { value: 'all', ar: 'الكل', en: 'All' },
  { value: 'free', ar: 'مجاني', en: 'Free' },
  { value: 'paid', ar: 'مدفوع', en: 'Paid' },
];

const CAPABILITIES = [
  { value: '', ar: 'كل القدرات', en: 'All capabilities' },
  { value: 'chat', ar: 'محادثة', en: 'Chat' },
  { value: 'vision', ar: 'صور', en: 'Vision' },
  { value: 'reasoning', ar: 'استدلال', en: 'Reasoning' },
  { value: 'coding', ar: 'برمجة', en: 'Coding' },
  { value: 'tools', ar: 'أدوات', en: 'Tools' },
  { value: 'embedding', ar: 'تضمين', en: 'Embedding' },
];

function priceBadge(status: PriceStatus, isAr: boolean) {
  switch (status) {
    case 'free':
      return { variant: 'emerald' as const, label: isAr ? 'مجاني' : 'Free' };
    case 'free_limited':
      return { variant: 'emerald' as const, label: isAr ? 'مجاني بحدود' : 'Free tier' };
    case 'free_trial':
      return { variant: 'blue' as const, label: isAr ? 'تجريبي' : 'Trial' };
    case 'free_plan':
      return { variant: 'blue' as const, label: isAr ? 'ضمن خطة' : 'In plan' };
    case 'paid':
      return { variant: 'gold' as const, label: isAr ? 'مدفوع' : 'Paid' };
    default:
      return { variant: 'slate' as const, label: isAr ? 'غير معروف' : 'Unknown' };
  }
}

function formatPrice(value: number | null): string {
  if (value === null) return '—';
  if (value === 0) return '$0';
  if (value < 0.01) return `$${value.toFixed(4)}`;
  if (value < 1) return `$${value.toFixed(3)}`;
  return `$${value.toFixed(2)}`;
}

function capabilityLabel(capability: string, isAr: boolean): string {
  const map: Record<string, { ar: string; en: string }> = {
    chat: { ar: 'محادثة', en: 'Chat' },
    vision: { ar: 'صور', en: 'Vision' },
    reasoning: { ar: 'استدلال', en: 'Reasoning' },
    coding: { ar: 'برمجة', en: 'Coding' },
    tools: { ar: 'أدوات', en: 'Tools' },
    embedding: { ar: 'تضمين', en: 'Embedding' },
    audio: { ar: 'صوت', en: 'Audio' },
    image_generation: { ar: 'توليد صور', en: 'Image gen' },
  };
  return map[capability]?.[isAr ? 'ar' : 'en'] ?? capability;
}

export function AdminAiModelsPage() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const { showToast } = useToast();

  const [providers, setProviders] = useState<AiProvider[]>([]);
  const [models, setModels] = useState<AiModel[]>([]);
  const [counts, setCounts] = useState<ModelCounts>({ all: 0, free: 0, paid: 0, unknown: 0 });
  const [loading, setLoading] = useState(true);
  const [type, setType] = useState<ModelFilter>('all');
  const [query, setQuery] = useState('');
  const [providerId, setProviderId] = useState<string>('');
  const [capability, setCapability] = useState('');
  const [sort, setSort] = useState<'name' | 'price' | 'context' | 'latency'>('name');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [priceEditor, setPriceEditor] = useState<{ model: AiModel; status: PriceStatus; input: string; output: string } | null>(null);
  const debouncedQuery = useDebounce(query, 300);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await aiPlatformApi.listModels({
        type,
        q: debouncedQuery.trim() || undefined,
        providerId: providerId ? Number(providerId) : undefined,
        capability: capability || undefined,
        sort,
      });
      setModels(data.models);
      setCounts(data.counts);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : isAr ? 'تعذّر تحميل النماذج' : 'Could not load models', 'error');
    } finally {
      setLoading(false);
    }
  }, [capability, debouncedQuery, isAr, providerId, showToast, sort, type]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    aiPlatformApi
      .listProviders()
      .then((data) => setProviders(data.providers))
      .catch(() => setProviders([]));
  }, []);

  const patchModel = async (model: AiModel, patch: Record<string, unknown>, successMessage: string) => {
    setBusyId(model.id);
    try {
      await aiPlatformApi.updateModel(model.id, patch);
      setModels((prev) => prev.map((item) => (item.id === model.id ? { ...item, ...patch } as AiModel : item)));
      showToast(successMessage);
      await load();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : isAr ? 'تعذّر التحديث' : 'Update failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const runTest = async (model: AiModel) => {
    setBusyId(model.id);
    try {
      const { result } = await aiPlatformApi.testModel(model.id, true);
      if (result.ok) {
        showToast(
          isAr
            ? `نجح · ${result.latencyMs}ms${result.toolCalling ? ' · يدعم الأدوات' : ''}`
            : `Passed · ${result.latencyMs}ms${result.toolCalling ? ' · tool calling' : ''}`
        );
      } else {
        showToast(isAr ? `فشل: ${result.error ?? ''}` : `Failed: ${result.error ?? ''}`, 'error');
      }
      await load();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : isAr ? 'فشل الاختبار' : 'Test failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const removeModel = async (model: AiModel) => {
    setBusyId(model.id);
    try {
      await aiPlatformApi.deleteModel(model.id);
      showToast(isAr ? 'تم حذف النموذج' : 'Model deleted');
      await load();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : isAr ? 'تعذّر الحذف' : 'Delete failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const savePrice = async () => {
    if (!priceEditor) return;
    const input = priceEditor.input.trim() === '' ? null : Number(priceEditor.input);
    const output = priceEditor.output.trim() === '' ? null : Number(priceEditor.output);
    if ((input !== null && Number.isNaN(input)) || (output !== null && Number.isNaN(output))) {
      showToast(isAr ? 'قيمة سعر غير صالحة' : 'Invalid price value', 'error');
      return;
    }
    await patchModel(
      priceEditor.model,
      { priceStatus: priceEditor.status, pricing: { input, output, currency: 'USD', unit: 'per_1m_tokens' } },
      isAr ? 'تم تحديث التصنيف السعري' : 'Pricing updated'
    );
    setPriceEditor(null);
  };

  const freeShare = counts.all > 0 ? Math.round((counts.free / counts.all) * 100) : 0;

  const stats = useMemo(
    () => [
      { label: isAr ? 'كل النماذج' : 'All models', value: counts.all, hint: `${providers.length} ${isAr ? 'خدمة' : 'providers'}` },
      { label: isAr ? 'مجاني' : 'Free', value: counts.free, hint: `${freeShare}% ${isAr ? 'من الكتالوج' : 'of catalogue'}` },
      { label: isAr ? 'مدفوع' : 'Paid', value: counts.paid, hint: isAr ? 'أسعار معلنة' : 'declared prices' },
      { label: isAr ? 'غير محدد' : 'Unknown', value: counts.unknown, hint: isAr ? 'لا يُخمّن أبدًا' : 'never guessed' },
    ],
    [counts, freeShare, isAr, providers.length]
  );

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-5 pb-16">
        <header className="space-y-3">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold text-[#0F1B17] dark:text-[#F3F1EA] sm:text-2xl">
              <Boxes className="h-5 w-5 text-[#065F46] dark:text-[#C9A14A]" />
              {isAr ? 'كتالوج النماذج' : 'Model catalogue'}
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#5E6D67] dark:text-[#8FA39B] sm:text-sm">
              {isAr
                ? 'كل نموذج مكتشف من الخدمات، مع تصنيف مجاني/مدفوع مبني على بيانات الخدمة نفسها — لا تخمين. فعّل ما تريده واختبره قبل الاستخدام.'
                : 'Every model discovered from your providers, with free/paid classification from provider data — never guessed. Enable and test what you need.'}
            </p>
          </div>
          <AiAdminTabs />
        </header>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.map((item) => (
            <Card key={item.label} className="p-3.5">
              <p className="text-[11px] font-medium text-[#5E6D67] dark:text-[#8FA39B]">{item.label}</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#0F1B17] dark:text-[#F3F1EA]">{item.value}</p>
              <p className="mt-0.5 text-[10px] text-[#5E6D67] dark:text-[#8FA39B]">{item.hint}</p>
            </Card>
          ))}
        </div>

        <Card className="space-y-3 p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-black/10 p-1 dark:border-emerald-200/12" role="tablist">
              {FILTERS.map((filter) => {
                const active = type === filter.value;
                const count = filter.value === 'all' ? counts.all : filter.value === 'free' ? counts.free : counts.paid;
                return (
                  <button
                    key={filter.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setType(filter.value)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-[#065F46] text-white dark:bg-[#0D7A5B]'
                        : 'text-[#3C4B45] hover:bg-black/5 dark:text-[#B8C7C0] dark:hover:bg-white/5'
                    }`}
                  >
                    {isAr ? filter.ar : filter.en}
                    <span className={`ms-1.5 tabular-nums ${active ? 'opacity-80' : 'opacity-60'}`}>{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-[#5E6D67] start-3" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={isAr ? 'ابحث باسم النموذج أو الخدمة…' : 'Search model or provider…'}
                className="w-full rounded-xl border border-black/12 bg-white py-2 ps-9 pe-3 text-xs text-[#0F1B17] placeholder:text-slate-400 focus:border-[#065F46] focus:outline-none focus:ring-2 focus:ring-[#065F46]/15 dark:border-emerald-200/15 dark:bg-[#0D1C17] dark:text-[#F3F1EA]"
              />
            </div>

            <Select value={providerId} onChange={(event) => setProviderId(event.target.value)} className="!w-auto min-w-[140px] !py-2 text-xs">
              <option value="">{isAr ? 'كل الخدمات' : 'All providers'}</option>
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.name}
                </option>
              ))}
            </Select>

            <Select value={capability} onChange={(event) => setCapability(event.target.value)} className="!w-auto min-w-[130px] !py-2 text-xs">
              {CAPABILITIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {isAr ? item.ar : item.en}
                </option>
              ))}
            </Select>

            <Select
              value={sort}
              onChange={(event) => setSort(event.target.value as typeof sort)}
              className="!w-auto min-w-[120px] !py-2 text-xs"
            >
              <option value="name">{isAr ? 'الاسم' : 'Name'}</option>
              <option value="price">{isAr ? 'الأرخص' : 'Cheapest'}</option>
              <option value="context">{isAr ? 'أكبر سياق' : 'Largest context'}</option>
              <option value="latency">{isAr ? 'الأسرع' : 'Fastest'}</option>
            </Select>
          </div>
        </Card>

        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2, 3, 4].map((index) => (
              <Skeleton key={index} className="h-20" />
            ))}
          </div>
        ) : models.length === 0 ? (
          <Card className="p-8 text-center">
            <SlidersHorizontal className="mx-auto h-6 w-6 text-[#065F46] dark:text-[#C9A14A]" />
            <h2 className="mt-3 text-base font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
              {type === 'free' ? (isAr ? 'لا توجد نماذج مجانية بعد' : 'No free models yet') : isAr ? 'لا توجد نماذج' : 'No models'}
            </h2>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#5E6D67] dark:text-[#8FA39B]">
              {isAr
                ? 'أضف خدمة من صفحة الخدمات ثم اضغط «اكتشاف» لجلب الكتالوج الحقيقي. النماذج التي لا تعلن سعرًا تبقى «غير محدد» ولا تُصنّف مجانية تلقائيًا.'
                : 'Add a provider on the Providers page, then press Discover to pull the real catalogue. Models without declared pricing stay “unknown” and are never auto-labelled free.'}
            </p>
          </Card>
        ) : (
          <div className="space-y-2">
            {models.map((model) => {
              const badge = priceBadge(model.priceStatus, isAr);
              const busy = busyId === model.id;
              return (
                <Card key={model.id} className="p-3.5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 dir="ltr" className="truncate text-sm font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
                          {model.modelId}
                        </h3>
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                        {!model.isEnabled && <Badge variant="slate">{isAr ? 'موقوف' : 'Disabled'}</Badge>}
                        {model.isFavorite && <Star className="h-3.5 w-3.5 fill-[#C9A14A] text-[#C9A14A]" />}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#5E6D67] dark:text-[#8FA39B]">
                        <span>{model.providerName}</span>
                        <span>·</span>
                        <span>
                          {model.contextWindow ? `${Math.round(model.contextWindow / 1000)}k ${isAr ? 'سياق' : 'ctx'}` : isAr ? 'سياق غير معلن' : 'ctx n/a'}
                        </span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <span dir="ltr" className="tabular-nums">
                            {formatPrice(model.pricing.input)} / {formatPrice(model.pricing.output)}
                          </span>
                          <span className="opacity-70">{isAr ? 'لكل مليون توكن' : 'per 1M tokens'}</span>
                        </span>
                        {model.lastLatencyMs !== null && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Gauge className="h-3 w-3" />
                              {model.lastLatencyMs}ms
                            </span>
                          </>
                        )}
                        {model.successRate !== null && (
                          <>
                            <span>·</span>
                            <span className="tabular-nums">{model.successRate}%</span>
                          </>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {model.capabilities.slice(0, 5).map((item) => (
                          <span
                            key={item}
                            className="inline-flex items-center gap-1 rounded-md bg-black/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-[#3C4B45] dark:bg-white/[0.06] dark:text-[#B8C7C0]"
                          >
                            {item === 'vision' && <ImageIcon className="h-3 w-3" />}
                            {item === 'tools' && <Wrench className="h-3 w-3" />}
                            {capabilityLabel(item, isAr)}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void runTest(model)}
                        disabled={busy}
                        title={isAr ? 'اختبار حقيقي مع أدوات' : 'Real test with tools'}
                      >
                        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
                        {isAr ? 'اختبار' : 'Test'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void patchModel(model, { isEnabled: !model.isEnabled }, isAr ? 'تم التحديث' : 'Updated')}
                        disabled={busy}
                      >
                        {model.isEnabled ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <XCircle className="h-3.5 w-3.5" />}
                        {model.isEnabled ? (isAr ? 'مفعّل' : 'Enabled') : isAr ? 'تشغيل' : 'Enable'}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void patchModel(model, { isFavorite: !model.isFavorite }, isAr ? 'تم التحديث' : 'Updated')}
                        disabled={busy}
                        title={isAr ? 'تفضيل' : 'Favourite'}
                      >
                        <Star className={`h-3.5 w-3.5 ${model.isFavorite ? 'fill-[#C9A14A] text-[#C9A14A]' : ''}`} />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setPriceEditor({
                            model,
                            status: model.priceStatus,
                            input: model.pricing.input === null ? '' : String(model.pricing.input),
                            output: model.pricing.output === null ? '' : String(model.pricing.output),
                          })
                        }
                        title={isAr ? 'تصنيف السعر' : 'Price classification'}
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                        onClick={() => void removeModel(model)}
                        disabled={busy}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  {model.lastTestError && (
                    <p className="mt-2 rounded-lg bg-rose-500/10 px-2.5 py-1.5 text-[11px] leading-relaxed text-rose-700 dark:text-rose-300">
                      {model.lastTestError}
                    </p>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {priceEditor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-black/10 bg-white p-5 dark:border-emerald-200/12 dark:bg-[#0B1713]">
            <h2 className="text-sm font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
              {isAr ? 'تصنيف السعر' : 'Price classification'}
            </h2>
            <p dir="ltr" className="mt-0.5 truncate text-[11px] text-[#5E6D67] dark:text-[#8FA39B]">
              {priceEditor.model.modelId}
            </p>
            <div className="mt-3 space-y-3">
              <Select
                label={isAr ? 'الحالة' : 'Status'}
                value={priceEditor.status}
                onChange={(event) => setPriceEditor({ ...priceEditor, status: event.target.value as PriceStatus })}
              >
                <option value="free">{isAr ? 'مجاني' : 'Free'}</option>
                <option value="free_limited">{isAr ? 'مجاني بحدود' : 'Free (limited)'}</option>
                <option value="free_trial">{isAr ? 'تجريبي' : 'Free trial'}</option>
                <option value="free_plan">{isAr ? 'ضمن خطة' : 'Included in plan'}</option>
                <option value="paid">{isAr ? 'مدفوع' : 'Paid'}</option>
                <option value="unknown">{isAr ? 'غير معروف' : 'Unknown'}</option>
              </Select>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  label={isAr ? 'سعر الإدخال / مليون' : 'Input / 1M'}
                  dir="ltr"
                  value={priceEditor.input}
                  onChange={(event) => setPriceEditor({ ...priceEditor, input: event.target.value })}
                  placeholder="0"
                />
                <Input
                  label={isAr ? 'سعر الإخراج / مليون' : 'Output / 1M'}
                  dir="ltr"
                  value={priceEditor.output}
                  onChange={(event) => setPriceEditor({ ...priceEditor, output: event.target.value })}
                  placeholder="0"
                />
              </div>
              <p className="text-[11px] leading-relaxed text-[#5E6D67] dark:text-[#8FA39B]">
                {isAr
                  ? 'التصنيف اليدوي يُسجَّل كمصدر «manual» ويُستخدم في التوجيه الاقتصادي.'
                  : 'Manual classification is stored with source “manual” and drives economy routing.'}
              </p>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setPriceEditor(null)}>
                {isAr ? 'إلغاء' : 'Cancel'}
              </Button>
              <Button onClick={() => void savePrice()}>
                <ChevronDown className="h-4 w-4" />
                {isAr ? 'حفظ' : 'Save'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
