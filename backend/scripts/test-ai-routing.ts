/**
 * Routing tests — run with: npm run test:ai
 * (node --experimental-strip-types, no test framework needed)
 *
 * Covers the decisions that must never regress: free/paid classification, task profiling,
 * candidate ranking (including the free-only mode and manual pinning) and the circuit breaker.
 */
import assert from 'node:assert/strict';
import { classifyPricing, inferCapabilities } from '../src/services/ai/adapters.ts';
import { analyzeTask } from '../src/services/ai/classify.ts';
import { FAILURE_THRESHOLD, OPEN_MS, isBreakerBlocking } from '../src/services/ai/circuit.ts';
import { DEFAULT_POLICY, isFreeModel, rankCandidates, type RoutingPolicy } from '../src/services/ai/router.ts';
import type { ModelView } from '../src/services/ai/models.ts';

let passed = 0;
const failures: string[] = [];

function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
  } catch (error) {
    failures.push(`${name}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function model(overrides: Partial<ModelView> & { modelId: string; providerId: number }): ModelView {
  return {
    id: overrides.providerId * 100,
    providerId: overrides.providerId,
    providerName: `P${overrides.providerId}`,
    providerSlug: `p${overrides.providerId}`,
    protocol: 'openai',
    modelId: overrides.modelId,
    displayName: overrides.modelId,
    description: '',
    contextWindow: 32_000,
    maxOutputTokens: 4096,
    capabilities: ['chat', 'tools'],
    pricing: { input: null, output: null, cached: null, currency: 'USD', unit: 'per_1m_tokens', source: 'none', updatedAt: null },
    priceStatus: 'unknown',
    priceStatusLabel: 'غير معروف',
    status: 'available',
    isEnabled: true,
    isFavorite: false,
    isDefault: false,
    lastTestedAt: null,
    lastTestOk: null,
    lastTestError: null,
    lastLatencyMs: null,
    successCount: 0,
    failureCount: 0,
    successRate: null,
    createdAt: '',
    updatedAt: '',
    ...overrides,
  } as ModelView;
}

function policy(overrides: Partial<RoutingPolicy> = {}): RoutingPolicy {
  return { ...DEFAULT_POLICY, ...overrides };
}

/* ------------------------------------------------------------ price status */
test('a model priced at zero on both sides is free', () => {
  assert.equal(classifyPricing({ input: 0, output: 0 }, 'openrouter'), 'free');
});

test('a priced model is paid even when the price is tiny', () => {
  assert.equal(classifyPricing({ input: 0.0000001, output: 0 }, 'openrouter'), 'paid');
});

test('a model without declared pricing stays unknown, never free', () => {
  assert.equal(classifyPricing(undefined, 'none'), 'unknown');
  assert.equal(classifyPricing({}, 'provider'), 'unknown');
  assert.equal(classifyPricing({ input: 0, output: 0 }, 'none'), 'unknown');
});

test('free statuses are the only ones the free router accepts', () => {
  assert.equal(isFreeModel(model({ providerId: 1, modelId: 'a', priceStatus: 'free' })), true);
  assert.equal(isFreeModel(model({ providerId: 1, modelId: 'a', priceStatus: 'free_limited' })), true);
  assert.equal(isFreeModel(model({ providerId: 1, modelId: 'a', priceStatus: 'unknown' })), false);
  assert.equal(isFreeModel(model({ providerId: 1, modelId: 'a', priceStatus: 'paid' })), false);
});

test('capabilities are inferred from the model id without inventing vision', () => {
  assert.deepEqual(new Set(inferCapabilities('gpt-4o-mini')), new Set(['chat', 'tools', 'vision']));
  assert.ok(!inferCapabilities('text-embedding-3-small').includes('chat'));
  assert.ok(inferCapabilities('deepseek-reasoner').includes('reasoning'));
  assert.ok(!inferCapabilities('gpt-4o-mini').includes('reasoning'));
});

/* --------------------------------------------------------------- profiling */
test('Arabic analysis prompts need reasoning and are profiled as analysis', () => {
  const profile = analyzeTask({ message: 'حلّل حضور الطلاب هذا الشهر وأعطني تقريراً' });
  assert.equal(profile.taskType, 'analysis');
  assert.equal(profile.needsReasoning, true);
  assert.ok(profile.complexity > 0.2);
});

test('a short greeting stays a quick question', () => {
  const profile = analyzeTask({ message: 'السلام عليكم' });
  assert.equal(profile.taskType, 'quick_qa');
  assert.equal(profile.needsReasoning, false);
  assert.equal(profile.preferFast, true);
});

test('an image attachment forces the vision profile', () => {
  const profile = analyzeTask({ message: 'اقرأ هذه الصفحة', hasImages: true });
  assert.equal(profile.taskType, 'vision');
  assert.equal(profile.needsVision, true);
});

/* ---------------------------------------------------------------- ranking */
const cheapPaid = model({
  providerId: 1,
  modelId: 'cheap-paid',
  priceStatus: 'paid',
  pricing: { input: 0.1, output: 0.2, cached: null, currency: 'USD', unit: 'per_1m_tokens', source: 'api', updatedAt: null },
});
const freeModel = model({ providerId: 2, modelId: 'free-chat', priceStatus: 'free' });
const strongPaid = model({
  providerId: 3,
  modelId: 'strong-paid',
  priceStatus: 'paid',
  capabilities: ['chat', 'tools', 'reasoning'],
  contextWindow: 200_000,
  pricing: { input: 3, output: 15, cached: null, currency: 'USD', unit: 'per_1m_tokens', source: 'api', updatedAt: null },
});

test('auto mode ranks on quality and reliability, not price alone', () => {
  const profile = analyzeTask({ message: 'اشرح الفرق بين الروايات وقارن بينها' });
  const ranked = rankCandidates({ models: [cheapPaid, freeModel, strongPaid], profile, policy: policy({ mode: 'auto' }) });
  assert.ok(ranked.length >= 2);
  assert.notEqual(ranked[0]?.model.modelId, 'cheap-paid', 'the cheapest model must not win by default');
});

test('free mode drops every paid model', () => {
  const profile = analyzeTask({ message: 'كم عدد الطلاب؟' });
  const ranked = rankCandidates({ models: [cheapPaid, freeModel, strongPaid], profile, policy: policy({ mode: 'free' }) });
  assert.deepEqual(ranked.map((candidate) => candidate.model.modelId), ['free-chat']);
});

test('free mode returns nothing when no free model exists', () => {
  const profile = analyzeTask({ message: 'كم عدد الطلاب؟' });
  const ranked = rankCandidates({ models: [cheapPaid, strongPaid], profile, policy: policy({ mode: 'free' }) });
  assert.equal(ranked.length, 0);
});

test('an open circuit breaker removes the provider from the ranking', () => {
  const profile = analyzeTask({ message: 'كم عدد الطلاب؟' });
  const health = new Map([[1, { state: 'open', consecutiveFailures: 3 }]]);
  const ranked = rankCandidates({
    models: [cheapPaid, freeModel],
    profile,
    policy: policy({ mode: 'auto' }),
    providerHealth: health,
  });
  assert.ok(ranked.every((candidate) => candidate.model.providerId !== 1));
});

test('manual selection is pinned first but keeps the ranked fallbacks behind it', () => {
  const profile = analyzeTask({ message: 'كم عدد الطلاب؟' });
  const ranked = rankCandidates({
    models: [cheapPaid, freeModel, strongPaid],
    profile,
    policy: policy({ mode: 'manual' }),
    manual: { providerId: 1, modelId: 'cheap-paid' },
  });
  assert.equal(ranked[0]?.model.modelId, 'cheap-paid');
  assert.ok(ranked.length > 1, 'a failing manual model must still have somewhere to fail over to');
});

test('vision requests never reach a model without vision support', () => {
  const profile = analyzeTask({ message: 'اقرأ الصورة', hasImages: true });
  const ranked = rankCandidates({ models: [freeModel], profile, policy: policy({ mode: 'auto' }) });
  assert.equal(ranked.length, 0);
});

test('disabled and unavailable models are never candidates', () => {
  const profile = analyzeTask({ message: 'كم عدد الطلاب؟' });
  const ranked = rankCandidates({
    models: [
      model({ providerId: 4, modelId: 'disabled', isEnabled: false }),
      model({ providerId: 5, modelId: 'gone', status: 'unavailable' }),
      freeModel,
    ],
    profile,
    policy: policy({ mode: 'auto' }),
  });
  assert.deepEqual(ranked.map((candidate) => candidate.model.modelId), ['free-chat']);
});

test('disallowed providers are filtered out', () => {
  const profile = analyzeTask({ message: 'كم عدد الطلاب؟' });
  const ranked = rankCandidates({
    models: [cheapPaid, freeModel],
    profile,
    policy: policy({ mode: 'auto', disallowedProviderIds: [2] }),
  });
  assert.ok(ranked.every((candidate) => candidate.model.providerId !== 2));
});

/* --------------------------------------------------------------- breaker */
test('a closed breaker never blocks', () => {
  assert.equal(isBreakerBlocking({ state: 'closed', consecutiveFailures: 0, nextProbeAt: null }), false);
});

test('an open breaker blocks until the probe window elapses', () => {
  const now = Date.now();
  const state = { state: 'open' as const, consecutiveFailures: FAILURE_THRESHOLD, nextProbeAt: now + OPEN_MS };
  assert.equal(isBreakerBlocking(state, now), true);
  assert.equal(isBreakerBlocking(state, now + OPEN_MS + 1), false, 'the breaker must allow a probe after the cooldown');
});

test('an undefined breaker state is treated as closed', () => {
  assert.equal(isBreakerBlocking(undefined), false);
});

/* ---------------------------------------------------------------- summary */
if (failures.length > 0) {
  console.error(`\n${failures.length} failing:\n- ${failures.join('\n- ')}\n`);
  process.exit(1);
}
console.log(`routing tests: ${passed} passed`);
