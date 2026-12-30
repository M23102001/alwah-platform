import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Clock,
  Loader2,
  Route,
  Save,
  Sparkles,
  Timer,
  Wand2,
} from 'lucide-react';
import { Badge, Button, Card, Input, Select, Skeleton } from '../../components/ui';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import { useToast } from '../../hooks/useToast';
import { ApiError } from '../../services/api';
import {
  aiPlatformApi,
  type AiModel,
  type AiProvider,
  type RoutingMode,
  type RoutingPolicy,
  type RoutingPreview,
} from '../../services/aiPlatform.api';
import { AiAdminTabs } from './ai/AiAdminTabs';

const MODES: Array<{ value: RoutingMode; ar: string; en: string; descAr: string; descEn: string }> = [
  { value: 'auto', ar: 'تلقائي', en: 'Auto', descAr: 'وازن الجودة والتكلفة والسرعة والموثوقية', descEn: 'Balance quality, cost, speed and reliability' },
  { value: 'fast', ar: 'الأسرع', en: 'Fastest', descAr: 'أولوية لزمن الاستجابة', descEn: 'Prioritise latency' },
  { value: 'quality', ar: 'الأعلى جودة', en: 'Best quality', descAr: 'أولوية للقدرات والاستدلال والسياق', descEn: 'Prioritise capability and reasoning' },
  { value: 'economy', ar: 'اقتصادي', en: 'Economy', descAr: 'أقل تكلفة ممكنة مع الحفاظ على الجودة', descEn: 'Cheapest that still qualifies' },
  { value: 'free', ar: 'مجاني فقط', en: 'Free only', descAr: 'نماذج مجانية فقط — بلا تكلفة', descEn: 'Free models only — zero cost' },
  { value: 'manual', ar: 'يدوي', en: 'Manual', descAr: 'اختيار نموذج محدد مع تحويل تلقائي عند الفشل', descEn: 'Pin a model, still fail over on failure' },
];

export function AdminAiRoutingPage() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const { showToast } = useToast();

  const [policy, setPolicy] = useState<RoutingPolicy | null>(null);
  const [providers, setProviders] = useState<AiProvider[]>([]);
  const [models, setModels] = useState<AiModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewMessage, setPreviewMessage] = useState(isAr ? 'حلّل حضور الطلاب هذا الشهر وأعطني خطة تحسين' : 'Analyse attendance this month and suggest a plan');
  const [preview, setPreview] = useState<RoutingPreview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [logs, setLogs] = useState<Array<Record<string, unknown>>>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [routing, modelList, failovers] = await Promise.all([
        aiPlatformApi.getRouting(),
        aiPlatformApi.listModels({ type: 'all' }),
        aiPlatformApi.failoverLogs(20),
      ]);
      setPolicy(routing.policy);
      setProviders(routing.providers);
      setModels(modelList.models);
      setLogs(failovers.logs);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : isAr ? 'تعذّر تحميل الإعدادات' : 'Could not load settings', 'error');
    } finally {
      setLoading(false);
    }
  }, [isAr, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    if (!policy) return;
    setSaving(true);
    try {
      const { policy: next } = await aiPlatformApi.saveRouting(policy);
      setPolicy(next);
      showToast(isAr ? 'تم حفظ سياسة التوجيه' : 'Routing policy saved');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : isAr ? 'تعذّر الحفظ' : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const runPreview = async () => {
    if (!previewMessage.trim()) return;
    setPreviewing(true);
    try {
      const result = await aiPlatformApi.previewRouting({ message: previewMessage, mode: policy?.mode });
      setPreview(result);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : isAr ? 'تعذّرت المعاينة' : 'Preview failed', 'error');
    } finally {
      setPreviewing(false);
    }
  };

  const primaryModels = models.filter((model) => model.providerId === policy?.primaryProviderId);
  const secondaryModels = models.filter((model) => model.providerId === policy?.secondaryProviderId);

  if (loading || !policy) {
    return (
      <DashboardLayout>
        <div className="mx-auto max-w-6xl space-y-4 pb-16">
          <Skeleton className="h-24" />
          <Skeleton className="h-64" />
          <Skeleton className="h-48" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-5 pb-16">
        <header className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-2 text-xl font-bold text-[#0F1B17] dark:text-[#F3F1EA] sm:text-2xl">
                <Route className="h-5 w-5 text-[#065F46] dark:text-[#C9A14A]" />
                {isAr ? 'التوجيه والتحويل التلقائي' : 'Routing & failover'}
              </h1>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#5E6D67] dark:text-[#8FA39B] sm:text-sm">
                {isAr
                  ? 'حدّد كيف يختار النظام النموذج لكل طلب، ومتى يتحول إلى نموذج بديل عند الفشل. الأولوية دائمًا للجودة والموثوقية، والتكلفة عامل موزون لا حاكم.'
                  : 'Decide how a model is chosen per request and when to switch on failure. Quality and reliability lead; cost is a weighted signal, not the ruler.'}
              </p>
            </div>
            <Button onClick={() => void save()} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {isAr ? 'حفظ السياسة' : 'Save policy'}
            </Button>
          </div>
          <AiAdminTabs />
        </header>

        <Card className="p-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
            <Wand2 className="h-4 w-4" />
            {isAr ? 'وضع التوجيه' : 'Routing mode'}
          </h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {MODES.map((mode) => {
              const active = policy.mode === mode.value;
              return (
                <button
                  key={mode.value}
                  type="button"
                  onClick={() => setPolicy({ ...policy, mode: mode.value })}
                  aria-pressed={active}
                  className={`rounded-xl border p-3 text-start transition ${
                    active
                      ? 'border-[#065F46] bg-[#065F46]/8 ring-2 ring-[#065F46]/15 dark:border-[#C9A14A] dark:bg-[#C9A14A]/10 dark:ring-[#C9A14A]/20'
                      : 'border-black/10 hover:border-[#065F46]/40 dark:border-emerald-200/12'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F1B17] dark:text-[#F3F1EA]">{isAr ? mode.ar : mode.en}</span>
                    {active && <CheckCircle2 className="h-3.5 w-3.5 text-[#065F46] dark:text-[#C9A14A]" />}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#5E6D67] dark:text-[#8FA39B]">
                    {isAr ? mode.descAr : mode.descEn}
                  </p>
                </button>
              );
            })}
          </div>
        </Card>

        <div className="grid gap-3 lg:grid-cols-2">
          <Card className="space-y-3 p-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
              <Sparkles className="h-4 w-4" />
              {isAr ? 'النموذج الأساسي والاحتياطي' : 'Primary & secondary model'}
            </h2>
            <Select
              label={isAr ? 'الخدمة الأساسية' : 'Primary provider'}
              value={policy.primaryProviderId ?? ''}
              onChange={(event) => {
                const value = event.target.value ? Number(event.target.value) : null;
                setPolicy({ ...policy, primaryProviderId: value, primaryModel: null });
              }}
            >
              <option value="">{isAr ? 'بدون تثبيت' : 'Not pinned'}</option>
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.name}
                </option>
              ))}
            </Select>
            <Select
              label={isAr ? 'النموذج الأساسي' : 'Primary model'}
              value={policy.primaryModel ?? ''}
              onChange={(event) => setPolicy({ ...policy, primaryModel: event.target.value || null })}
              disabled={!policy.primaryProviderId}
            >
              <option value="">{isAr ? 'اختر نموذجًا' : 'Select a model'}</option>
              {primaryModels.map((model) => (
                <option key={model.id} value={model.modelId}>
                  {model.modelId}
                </option>
              ))}
            </Select>
            <Select
              label={isAr ? 'الخدمة الاحتياطية' : 'Secondary provider'}
              value={policy.secondaryProviderId ?? ''}
              onChange={(event) => {
                const value = event.target.value ? Number(event.target.value) : null;
                setPolicy({ ...policy, secondaryProviderId: value, secondaryModel: null });
              }}
            >
              <option value="">{isAr ? 'بدون تثبيت' : 'Not pinned'}</option>
              {providers.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.name}
                </option>
              ))}
            </Select>
            <Select
              label={isAr ? 'النموذج الاحتياطي' : 'Secondary model'}
              value={policy.secondaryModel ?? ''}
              onChange={(event) => setPolicy({ ...policy, secondaryModel: event.target.value || null })}
              disabled={!policy.secondaryProviderId}
            >
              <option value="">{isAr ? 'اختر نموذجًا' : 'Select a model'}</option>
              {secondaryModels.map((model) => (
                <option key={model.id} value={model.modelId}>
                  {model.modelId}
                </option>
              ))}
            </Select>
          </Card>

          <Card className="space-y-3 p-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
              <ArrowRightLeft className="h-4 w-4" />
              {isAr ? 'سلوك التحويل عند الفشل' : 'Failover behaviour'}
            </h2>
            <label className="flex items-start gap-2 rounded-xl border border-black/10 p-3 dark:border-emerald-200/12">
              <input
                type="checkbox"
                checked={policy.failoverEnabled}
                onChange={(event) => setPolicy({ ...policy, failoverEnabled: event.target.checked })}
                className="mt-0.5 h-4 w-4 accent-[#065F46]"
              />
              <span className="text-xs leading-relaxed text-[#0F1B17] dark:text-[#F3F1EA]">
                {isAr ? 'التحويل التلقائي إلى نموذج بديل عند فشل الخدمة' : 'Automatically switch to a backup model on failure'}
                <span className="mt-0.5 block text-[11px] text-[#5E6D67] dark:text-[#8FA39B]">
                  {isAr
                    ? 'لا يتم التحويل عند خطأ المفتاح أو الطلب غير الصالح — لأن إعادة المحاولة لن تفيد.'
                    : 'Never on auth or invalid-request errors — retrying cannot help there.'}
                </span>
              </span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <Input
                label={isAr ? 'محاولات لكل خدمة' : 'Retries per provider'}
                type="number"
                dir="ltr"
                value={policy.maxRetries}
                onChange={(event) => setPolicy({ ...policy, maxRetries: Number(event.target.value) })}
              />
              <Input
                label={isAr ? 'أقصى عدد تحويلات' : 'Max switches'}
                type="number"
                dir="ltr"
                value={policy.maxSwitches}
                onChange={(event) => setPolicy({ ...policy, maxSwitches: Number(event.target.value) })}
              />
              <Input
                label={isAr ? 'مهلة الطلب (ms)' : 'Request timeout (ms)'}
                type="number"
                dir="ltr"
                value={policy.timeoutMs}
                onChange={(event) => setPolicy({ ...policy, timeoutMs: Number(event.target.value) })}
              />
              <Input
                label={isAr ? 'تأخير إعادة المحاولة (ms)' : 'Retry delay (ms)'}
                type="number"
                dir="ltr"
                value={policy.retryDelayMs}
                onChange={(event) => setPolicy({ ...policy, retryDelayMs: Number(event.target.value) })}
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-[#0F1B17] dark:text-[#F3F1EA]">
              <input
                type="checkbox"
                checked={policy.preferLatency}
                onChange={(event) => setPolicy({ ...policy, preferLatency: event.target.checked })}
                className="h-4 w-4 accent-[#065F46]"
              />
              {isAr ? 'تفضيل الخدمات الأسرع في التعادل' : 'Prefer faster providers on ties'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <Input
                label={isAr ? 'سقف تكلفة الطلب ($)' : 'Max cost per request ($)'}
                dir="ltr"
                value={policy.maxCostPerRequest ?? ''}
                onChange={(event) =>
                  setPolicy({ ...policy, maxCostPerRequest: event.target.value === '' ? null : Number(event.target.value) })
                }
                placeholder="—"
              />
              <Input
                label={isAr ? 'الميزانية الشهرية ($)' : 'Monthly budget ($)'}
                dir="ltr"
                value={policy.monthlyBudget ?? ''}
                onChange={(event) => setPolicy({ ...policy, monthlyBudget: event.target.value === '' ? null : Number(event.target.value) })}
                placeholder="—"
              />
            </div>
          </Card>
        </div>

        <Card className="space-y-3 p-4">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
            <Timer className="h-4 w-4" />
            {isAr ? 'معاينة القرار قبل الإرسال' : 'Preview the decision'}
          </h2>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={previewMessage}
              onChange={(event) => setPreviewMessage(event.target.value)}
              placeholder={isAr ? 'اكتب سؤالًا لمعرفة النموذج الذي سيُختار…' : 'Type a prompt to see which model would be chosen…'}
              className="flex-1 rounded-xl border border-black/12 bg-white px-3.5 py-2.5 text-xs text-[#0F1B17] placeholder:text-slate-400 focus:border-[#065F46] focus:outline-none focus:ring-2 focus:ring-[#065F46]/15 dark:border-emerald-200/15 dark:bg-[#0D1C17] dark:text-[#F3F1EA]"
            />
            <Button variant="secondary" onClick={() => void runPreview()} disabled={previewing}>
              {previewing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Route className="h-4 w-4" />}
              {isAr ? 'معاينة' : 'Preview'}
            </Button>
          </div>

          {preview && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="blue">{preview.profile.taskType}</Badge>
                <Badge variant="slate">
                  {isAr ? 'تعقيد' : 'complexity'} {preview.profile.complexity}
                </Badge>
                {preview.profile.needsReasoning && <Badge variant="gold">{isAr ? 'استدلال' : 'reasoning'}</Badge>}
                {preview.profile.needsVision && <Badge variant="gold">{isAr ? 'صور' : 'vision'}</Badge>}
                {preview.profile.needsLongContext && <Badge variant="slate">{isAr ? 'سياق طويل' : 'long ctx'}</Badge>}
              </div>
              {preview.candidates.length === 0 ? (
                <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200">
                  {isAr ? 'لا يوجد نموذج مؤهل حاليًا لهذا الطلب.' : 'No eligible model for this request right now.'}
                </p>
              ) : (
                <ol className="space-y-1.5">
                  {preview.candidates.map((candidate, index) => (
                    <li
                      key={`${candidate.providerId}-${candidate.modelId}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-black/8 px-3 py-2 dark:border-emerald-200/10"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#065F46]/10 text-[10px] font-bold text-[#065F46] dark:bg-[#C9A14A]/15 dark:text-[#C9A14A]">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <p dir="ltr" className="truncate text-xs font-semibold text-[#0F1B17] dark:text-[#F3F1EA]">
                            {candidate.modelId}
                          </p>
                          <p className="truncate text-[10px] text-[#5E6D67] dark:text-[#8FA39B]">
                            {candidate.providerName} · {candidate.reasons.join(' · ')}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-bold tabular-nums text-[#065F46] dark:text-[#C9A14A]">
                        {Math.round(candidate.score * 100)}%
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </Card>

        <Card className="p-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
            <Clock className="h-4 w-4" />
            {isAr ? 'سجل التحويلات' : 'Failover history'}
          </h2>
          {logs.length === 0 ? (
            <p className="text-[11px] text-[#5E6D67] dark:text-[#8FA39B]">
              {isAr ? 'لا توجد تحويلات مسجّلة بعد.' : 'No failovers recorded yet.'}
            </p>
          ) : (
            <ul className="space-y-1.5">
              {logs.map((log, index) => (
                <li
                  key={index}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-black/8 px-3 py-2 text-[11px] dark:border-emerald-200/10"
                >
                  <Badge variant="red">{String(log.failure_type ?? '')}</Badge>
                  <span dir="ltr" className="font-semibold text-[#0F1B17] dark:text-[#F3F1EA]">
                    {String(log.from_provider_name ?? '—')} → {String(log.to_provider_name ?? '—')}
                  </span>
                  <span className="truncate text-[#5E6D67] dark:text-[#8FA39B]">{String(log.from_model ?? '')}</span>
                  <span className="ms-auto text-[10px] text-[#5E6D67] dark:text-[#8FA39B]">
                    {String(log.created_at ?? '')}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {policy.mode === 'free' && (
          <div className="flex items-start gap-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/8 p-3 text-[11px] text-emerald-800 dark:text-emerald-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {isAr
              ? 'وضع «مجاني فقط» يرفض الطلب بخطأ واضح إذا لم يوجد نموذج مجاني مؤهل — ولا يتحول إلى نموذج مدفوع تلقائيًا.'
              : '“Free only” fails with a clear error when no free model qualifies — it never silently falls back to a paid model.'}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
