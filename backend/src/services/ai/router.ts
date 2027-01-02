import type { TaskProfile } from './classify';
import type { ModelView } from './models';

export type RoutingMode = 'auto' | 'fast' | 'quality' | 'economy' | 'free' | 'manual';

export interface RoutingPolicy {
  mode: RoutingMode;
  primaryProviderId: number | null;
  primaryModel: string | null;
  secondaryProviderId: number | null;
  secondaryModel: string | null;
  allowedProviderIds: number[];
  disallowedProviderIds: number[];
  taskModels: Record<string, string>;
  failoverEnabled: boolean;
  maxRetries: number;
  maxSwitches: number;
  retryDelayMs: number;
  timeoutMs: number;
  maxCostPerRequest: number | null;
  monthlyBudget: number | null;
  preferLatency: boolean;
}

export const DEFAULT_POLICY: RoutingPolicy = {
  mode: 'auto',
  primaryProviderId: null,
  primaryModel: null,
  secondaryProviderId: null,
  secondaryModel: null,
  allowedProviderIds: [],
  disallowedProviderIds: [],
  taskModels: {},
  failoverEnabled: true,
  maxRetries: 2,
  maxSwitches: 2,
  retryDelayMs: 800,
  timeoutMs: 45_000,
  maxCostPerRequest: null,
  monthlyBudget: null,
  preferLatency: false,
};

export interface Candidate {
  model: ModelView;
  score: number;
  reasons: string[];
}

export interface RoutingInput {
  models: ModelView[];
  profile: TaskProfile;
  policy: RoutingPolicy;
  providerHealth?: Map<number, { state: string; consecutiveFailures: number }>;
  manual?: { providerId: number; modelId: string };
}

const FREE_STATUSES = new Set(['free', 'free_limited', 'free_trial', 'free_plan']);

export function isFreeModel(model: ModelView): boolean {
  return FREE_STATUSES.has(model.priceStatus);
}

function priceScore(model: ModelView): number {
  if (isFreeModel(model)) return 1;
  if (model.priceStatus === 'unknown') return 0.5;
  const input = model.pricing.input ?? 0;
  const output = model.pricing.output ?? 0;
  const blended = input * 0.7 + output * 0.3;
  if (blended <= 0) return 0.9;
  // 0.15$/1M is cheap, 15$/1M is expensive — logarithmic so price never dominates alone.
  return Math.max(0, Math.min(1, 1 - Math.log10(1 + blended) / Math.log10(31)));
}

function reliabilityScore(model: ModelView): number {
  if (model.successRate === null) return 0.6;
  return Math.max(0, Math.min(1, model.successRate / 100));
}

function latencyScore(model: ModelView): number {
  if (model.lastLatencyMs === null) return 0.5;
  if (model.lastLatencyMs <= 800) return 1;
  if (model.lastLatencyMs >= 15_000) return 0;
  return 1 - (model.lastLatencyMs - 800) / 14_200;
}

function qualityScore(model: ModelView, profile: TaskProfile): number {
  let score = 0.35;
  const capabilities = new Set(model.capabilities);
  if (profile.needsReasoning && capabilities.has('reasoning')) score += 0.3;
  if (profile.taskType === 'coding' && capabilities.has('coding')) score += 0.25;
  if (profile.needsTools && capabilities.has('tools')) score += 0.1;
  if (profile.needsLongContext && (model.contextWindow ?? 0) >= 100_000) score += 0.2;
  if (profile.complexity > 0.6 && (model.contextWindow ?? 0) >= 32_000) score += 0.1;
  return Math.min(1, score);
}

export function capabilityMismatch(model: ModelView, profile: TaskProfile): string | null {
  const capabilities = new Set(model.capabilities);
  if (profile.needsVision && !capabilities.has('vision')) return 'النموذج لا يدعم تحليل الصور';
  if (profile.taskType === 'coding' && !capabilities.has('chat')) return 'النموذج غير مخصص للمحادثة';
  if (capabilities.has('embedding') && !capabilities.has('chat')) return 'نموذج تضمين وليس محادثة';
  return null;
}

const MODE_WEIGHTS: Record<Exclude<RoutingMode, 'manual'>, { quality: number; price: number; latency: number; reliability: number }> = {
  auto: { quality: 0.4, price: 0.2, latency: 0.2, reliability: 0.2 },
  fast: { quality: 0.2, price: 0.1, latency: 0.5, reliability: 0.2 },
  quality: { quality: 0.6, price: 0.05, latency: 0.1, reliability: 0.25 },
  economy: { quality: 0.2, price: 0.5, latency: 0.15, reliability: 0.15 },
  free: { quality: 0.3, price: 0.45, latency: 0.15, reliability: 0.1 },
};

/**
 * Ranks every eligible model. The cheapest model is never the automatic default: price is one
 * weighted signal among capability, quality, latency and measured reliability.
 */
export function rankCandidates(input: RoutingInput): Candidate[] {
  const { models, profile, policy } = input;
  const mode = policy.mode === 'manual' ? 'quality' : policy.mode;
  const weights = MODE_WEIGHTS[mode];
  const disallowed = new Set(policy.disallowedProviderIds);
  const allowed = new Set(policy.allowedProviderIds);

  const candidates: Candidate[] = [];
  for (const model of models) {
    const reasons: string[] = [];
    if (!model.isEnabled) continue;
    if (model.status === 'unavailable' || model.status === 'deprecated') continue;
    if (disallowed.has(model.providerId)) continue;
    if (allowed.size > 0 && !allowed.has(model.providerId)) continue;
    if (policy.mode === 'free' && !isFreeModel(model)) continue;

    const mismatch = capabilityMismatch(model, profile);
    if (mismatch) continue;

    const health = input.providerHealth?.get(model.providerId);
    if (health?.state === 'open') continue;

    if (policy.maxCostPerRequest !== null && model.priceStatus === 'paid') {
      const estimated = ((model.pricing.input ?? 0) + (model.pricing.output ?? 0)) / 1_000_000 * 1500;
      if (estimated > policy.maxCostPerRequest) continue;
    }

    const quality = qualityScore(model, profile);
    const price = priceScore(model);
    const latency = latencyScore(model);
    const reliability = reliabilityScore(model);
    let score =
      quality * weights.quality + price * weights.price + latency * weights.latency + reliability * weights.reliability;

    if (profile.preferFast) score += latency * 0.1;
    if (policy.preferLatency) score += latency * 0.15;
    if (policy.primaryProviderId === model.providerId && policy.primaryModel === model.modelId) score += 0.25;
    if (policy.secondaryProviderId === model.providerId && policy.secondaryModel === model.modelId) score += 0.1;
    if (health && health.consecutiveFailures > 0) score -= Math.min(0.3, health.consecutiveFailures * 0.1);
    if (model.isFavorite) score += 0.05;
    if (model.isDefault) score += 0.05;

    reasons.push(`quality ${(quality * 100).toFixed(0)}%`, `price ${(price * 100).toFixed(0)}%`, `latency ${(latency * 100).toFixed(0)}%`);
    if (health?.consecutiveFailures) reasons.push(`${health.consecutiveFailures} recent failure(s)`);
    if (isFreeModel(model)) reasons.push('free');

    candidates.push({ model, score: Math.round(score * 1000) / 1000, reasons });
  }

  const ranked = candidates.sort((a, b) => b.score - a.score);

  // Manual selection is pinned first but never a dead end: the ranked list stays behind it so a
  // failing chosen model still fails over with a visible trace.
  if (policy.mode === 'manual' && input.manual) {
    const manualModel = models.find(
      (model) =>
        model.providerId === input.manual!.providerId &&
        model.modelId === input.manual!.modelId &&
        model.isEnabled &&
        !capabilityMismatch(model, profile)
    );
    if (manualModel) {
      return [
        { model: manualModel, score: 1, reasons: ['manual selection'] },
        ...ranked.filter(
          (candidate) =>
            !(candidate.model.providerId === manualModel.providerId && candidate.model.modelId === manualModel.modelId)
        ),
      ];
    }
  }

  return ranked;
}

export interface TaskModelOverride {
  providerId: number;
  modelId: string;
}

/** Explicit per-task pinning wins over scoring, but still respects enablement and capabilities. */
export function resolveTaskOverride(models: ModelView[], policy: RoutingPolicy, profile: TaskProfile): TaskModelOverride | null {
  const key = policy.taskModels?.[profile.taskType];
  if (!key) return null;
  const [providerId, ...rest] = key.split(':');
  const modelId = rest.join(':');
  if (!providerId || !modelId) return null;
  const match = models.find((model) => model.providerId === Number(providerId) && model.modelId === modelId);
  if (!match || !match.isEnabled) return null;
  if (capabilityMismatch(match, profile)) return null;
  return { providerId: Number(providerId), modelId };
}
