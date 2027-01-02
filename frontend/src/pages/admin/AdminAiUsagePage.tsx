import { useCallback, useEffect, useState } from 'react';
import { Activity, AlertTriangle, Coins, Gauge, Loader2, RefreshCw, ShieldCheck, TrendingUp, Zap } from 'lucide-react';
import { Badge, Button, Card, Select, Skeleton } from '../../components/ui';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { useThemeAndLang } from '../../hooks/useThemeAndLang';
import { useToast } from '../../hooks/useToast';
import { ApiError } from '../../services/api';
import { aiPlatformApi, type UsageSummary } from '../../services/aiPlatform.api';
import { AiAdminTabs } from './ai/AiAdminTabs';

function formatCost(value: number | null): string {
  if (value === null) return '—';
  if (value === 0) return '$0';
  if (value < 0.0001) return '<$0.0001';
  return `$${value.toFixed(4)}`;
}

function compact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(value);
}

export function AdminAiUsagePage() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const { showToast } = useToast();

  const [days, setDays] = useState(30);
  const [summary, setSummary] = useState<UsageSummary | null>(null);
  const [budget, setBudget] = useState<{ monthlyBudget: number | null; spentThisMonth: number | null; currency: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await aiPlatformApi.usageSummary(days);
      setSummary(data.summary);
      setBudget(data.budget);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : isAr ? 'تعذّر تحميل الاستهلاك' : 'Could not load usage', 'error');
    } finally {
      setLoading(false);
    }
  }, [days, isAr, showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const successRate = summary && summary.totalRequests > 0 ? Math.round((summary.successful / summary.totalRequests) * 1000) / 10 : null;
  const maxDaily = summary ? Math.max(1, ...summary.daily.map((day) => day.requests)) : 1;
  const budgetShare =
    budget?.monthlyBudget && budget.spentThisMonth !== null ? Math.min(100, Math.round((budget.spentThisMonth / budget.monthlyBudget) * 100)) : null;

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-5 pb-16">
        <header className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="flex items-center gap-2 text-xl font-bold text-[#0F1B17] dark:text-[#F3F1EA] sm:text-2xl">
                <Gauge className="h-5 w-5 text-[#065F46] dark:text-[#C9A14A]" />
                {isAr ? 'الاستهلاك والجودة' : 'Usage & quality'}
              </h1>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#5E6D67] dark:text-[#8FA39B] sm:text-sm">
                {isAr
                  ? 'أرقام حقيقية من كل طلب: التوكنات، التحويلات، زمن الاستجابة، ونسبة النجاح لكل خدمة. التكلفة تظهر فقط عند وجود سعر معلن.'
                  : 'Real numbers from every request: tokens, failovers, latency and per-provider success. Cost appears only when a price is known.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Select value={days} onChange={(event) => setDays(Number(event.target.value))} className="!w-auto !py-2 text-xs">
                <option value={7}>{isAr ? 'آخر ٧ أيام' : 'Last 7 days'}</option>
                <option value={30}>{isAr ? 'آخر ٣٠ يومًا' : 'Last 30 days'}</option>
                <option value={90}>{isAr ? 'آخر ٩٠ يومًا' : 'Last 90 days'}</option>
              </Select>
              <Button variant="secondary" onClick={() => void load()} disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              </Button>
            </div>
          </div>
          <AiAdminTabs />
        </header>

        {loading || !summary ? (
          <div className="space-y-3">
            <Skeleton className="h-24" />
            <Skeleton className="h-40" />
            <Skeleton className="h-56" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { icon: Activity, label: isAr ? 'الطلبات' : 'Requests', value: compact(summary.totalRequests), hint: `${summary.failed} ${isAr ? 'فاشل' : 'failed'}` },
                {
                  icon: TrendingUp,
                  label: isAr ? 'التوكنات' : 'Tokens',
                  value: compact(summary.tokens.total),
                  hint: isAr
                    ? `${compact(summary.tokens.prompt)} إدخال · ${compact(summary.tokens.completion)} إخراج`
                    : `${compact(summary.tokens.prompt)} in · ${compact(summary.tokens.completion)} out`,
                },
                { icon: Zap, label: isAr ? 'التحويلات' : 'Failovers', value: String(summary.failovers), hint: isAr ? 'تبديل تلقائي' : 'auto switches' },
                {
                  icon: Coins,
                  label: isAr ? 'التكلفة' : 'Cost',
                  value: summary.cost.total === null ? (isAr ? 'غير معروفة' : 'Unknown') : formatCost(summary.cost.total),
                  hint:
                    summary.cost.total === null
                      ? isAr ? 'لا أسعار معلنة' : 'no declared prices'
                      : `${summary.cost.pricedRequests} ${isAr ? 'طلب مسعّر' : 'priced requests'}`,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <Card key={item.label} className="p-3.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5E6D67] dark:text-[#8FA39B]">
                      <Icon className="h-3.5 w-3.5" />
                      {item.label}
                    </div>
                    <p className="mt-1 text-xl font-bold tabular-nums text-[#0F1B17] dark:text-[#F3F1EA]">{item.value}</p>
                    <p className="mt-0.5 text-[10px] text-[#5E6D67] dark:text-[#8FA39B]">{item.hint}</p>
                  </Card>
                );
              })}
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              <Card className="p-4">
                <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
                  <ShieldCheck className="h-4 w-4" />
                  {isAr ? 'الموثوقية' : 'Reliability'}
                </h2>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold tabular-nums text-[#0F1B17] dark:text-[#F3F1EA]">
                    {successRate === null ? '—' : `${successRate}%`}
                  </span>
                  <span className="text-[11px] text-[#5E6D67] dark:text-[#8FA39B]">
                    {isAr ? 'نسبة نجاح الطلبات' : 'request success rate'}
                  </span>
                </div>
                <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${successRate ?? 0}%` }}
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-[#5E6D67] dark:text-[#8FA39B]">
                  <span>
                    {isAr ? 'متوسط الاستجابة' : 'Avg latency'}:{' '}
                    <strong className="tabular-nums text-[#0F1B17] dark:text-[#F3F1EA]">
                      {summary.avgLatencyMs === null ? '—' : `${summary.avgLatencyMs}ms`}
                    </strong>
                  </span>
                  <span>
                    {isAr ? 'ميزانية الشهر' : 'Month budget'}:{' '}
                    <strong className="tabular-nums text-[#0F1B17] dark:text-[#F3F1EA]">
                      {budget?.monthlyBudget
                        ? `$${(budget.spentThisMonth ?? 0).toFixed(4)} / $${budget.monthlyBudget}`
                        : isAr ? 'غير محددة' : 'not set'}
                    </strong>
                  </span>
                </div>
                {budgetShare !== null && (
                  <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-black/8 dark:bg-white/10">
                    <div
                      className={`h-full rounded-full ${budgetShare > 85 ? 'bg-rose-500' : 'bg-[#C9A14A]'}`}
                      style={{ width: `${budgetShare}%` }}
                    />
                  </div>
                )}
              </Card>

              <Card className="p-4">
                <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
                  <Activity className="h-4 w-4" />
                  {isAr ? 'الطلبات اليومية' : 'Daily requests'}
                </h2>
                {summary.daily.length === 0 ? (
                  <p className="text-[11px] text-[#5E6D67] dark:text-[#8FA39B]">{isAr ? 'لا بيانات بعد.' : 'No data yet.'}</p>
                ) : (
                  <div className="flex h-28 items-end gap-1">
                    {summary.daily.map((day) => (
                      <div key={day.day} className="group flex flex-1 flex-col items-center justify-end gap-1">
                        <div
                          className="w-full max-w-[34px] rounded-t bg-[#065F46]/70 transition group-hover:bg-[#065F46] dark:bg-emerald-500/60 dark:group-hover:bg-emerald-400"
                          style={{ height: `${Math.max(4, (day.requests / maxDaily) * 96)}px` }}
                          title={`${day.day}: ${day.requests}`}
                        />
                        <span className="text-[9px] tabular-nums text-[#5E6D67] dark:text-[#8FA39B]">
                          {day.day.slice(5)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            <Card className="p-4">
              <h2 className="mb-2 text-sm font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
                {isAr ? 'حسب الخدمة' : 'By provider'}
              </h2>
              {summary.byProvider.length === 0 ? (
                <p className="text-[11px] text-[#5E6D67] dark:text-[#8FA39B]">{isAr ? 'لا استهلاك مسجّل بعد.' : 'No usage recorded yet.'}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-xs">
                    <thead>
                      <tr className="text-start text-[10px] uppercase tracking-wide text-[#5E6D67] dark:text-[#8FA39B]">
                        <th className="pb-2 text-start font-semibold">{isAr ? 'الخدمة' : 'Provider'}</th>
                        <th className="pb-2 text-end font-semibold">{isAr ? 'الطلبات' : 'Requests'}</th>
                        <th className="pb-2 text-end font-semibold">{isAr ? 'التوكنات' : 'Tokens'}</th>
                        <th className="pb-2 text-end font-semibold">{isAr ? 'الفشل' : 'Failures'}</th>
                        <th className="pb-2 text-end font-semibold">{isAr ? 'التكلفة' : 'Cost'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.byProvider.map((row) => (
                        <tr key={`${row.providerId}-${row.providerName}`} className="border-t border-black/6 dark:border-emerald-200/8">
                          <td className="py-2 font-semibold text-[#0F1B17] dark:text-[#F3F1EA]">{row.providerName}</td>
                          <td className="py-2 text-end tabular-nums">{row.requests}</td>
                          <td className="py-2 text-end tabular-nums">{compact(row.tokens)}</td>
                          <td className="py-2 text-end tabular-nums">
                            {row.failures > 0 ? <span className="text-rose-600 dark:text-rose-400">{row.failures}</span> : 0}
                          </td>
                          <td className="py-2 text-end tabular-nums">{formatCost(row.cost)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <div className="grid gap-3 lg:grid-cols-2">
              <Card className="p-4">
                <h2 className="mb-2 text-sm font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
                  {isAr ? 'أكثر النماذج استخدامًا' : 'Top models'}
                </h2>
                {summary.byModel.length === 0 ? (
                  <p className="text-[11px] text-[#5E6D67] dark:text-[#8FA39B]">{isAr ? 'لا بيانات.' : 'No data.'}</p>
                ) : (
                  <ul className="space-y-1.5">
                    {summary.byModel.slice(0, 6).map((row) => (
                      <li key={row.modelId} className="flex items-center justify-between gap-2 text-[11px]">
                        <span dir="ltr" className="truncate font-semibold text-[#0F1B17] dark:text-[#F3F1EA]">
                          {row.modelId}
                        </span>
                        <span className="shrink-0 tabular-nums text-[#5E6D67] dark:text-[#8FA39B]">
                          {row.requests} · {compact(row.tokens)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card className="p-4">
                <h2 className="mb-2 text-sm font-bold text-[#0F1B17] dark:text-[#F3F1EA]">
                  {isAr ? 'حالة الخدمات' : 'Provider health'}
                </h2>
                {summary.availability.length === 0 ? (
                  <p className="text-[11px] text-[#5E6D67] dark:text-[#8FA39B]">{isAr ? 'لا خدمات.' : 'No providers.'}</p>
                ) : (
                  <ul className="space-y-1.5">
                    {summary.availability.map((row) => (
                      <li key={row.providerId} className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate font-semibold text-[#0F1B17] dark:text-[#F3F1EA]">{row.providerName}</span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          {row.state === 'open' && (
                            <Badge variant="red">
                              <AlertTriangle className="me-1 h-3 w-3" />
                              {isAr ? 'موقوف' : 'Open'}
                            </Badge>
                          )}
                          <span className="tabular-nums text-[#5E6D67] dark:text-[#8FA39B]">
                            {row.successRate === null ? '—' : `${row.successRate}%`}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
