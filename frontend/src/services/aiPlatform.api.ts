import { apiRequest } from './api';

export type ProviderProtocol = 'openai' | 'anthropic' | 'gemini' | 'custom';
export type ProviderStatus = 'active' | 'disabled' | 'auth_failed' | 'rate_limited' | 'unavailable';
export type PriceStatus = 'free' | 'free_limited' | 'free_trial' | 'free_plan' | 'paid' | 'unknown';
export type ModelStatus = 'new' | 'available' | 'unavailable' | 'deprecated' | 'unknown';
export type RoutingMode = 'auto' | 'fast' | 'quality' | 'economy' | 'free' | 'manual';
export type ModelFilter = 'all' | 'free' | 'paid' | 'unknown';

export interface AiProvider {
  id: number;
  slug: string;
  name: string;
  providerName: string;
  description: string;
  providerType: string;
  protocol: ProviderProtocol;
  category: string;
  status: ProviderStatus;
  isDefault: boolean;
  displayOrder: number;
  baseUrl: string;
  endpoints: Record<string, string>;
  headers: Record<string, string>;
  organizationId: string | null;
  projectId: string | null;
  timeoutMs: number;
  maxRetries: number;
  rateLimitRpm: number | null;
  hasKey: boolean;
  keyFingerprint: string | null;
  keyVersion: string | null;
  keyWeakSource: boolean;
  lastTestAt: string | null;
  lastTestOk: boolean | null;
  lastTestError: string | null;
  lastTestLatencyMs: number | null;
  modelCount: number;
  enabledModelCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AiModel {
  id: number;
  providerId: number;
  providerName: string;
  providerSlug: string;
  protocol: ProviderProtocol;
  modelId: string;
  displayName: string;
  description: string;
  contextWindow: number | null;
  maxOutputTokens: number | null;
  capabilities: string[];
  pricing: {
    input: number | null;
    output: number | null;
    cached: number | null;
    currency: string;
    unit: string;
    source: string;
    updatedAt: string | null;
  };
  priceStatus: PriceStatus;
  priceStatusLabel: string;
  status: ModelStatus;
  isEnabled: boolean;
  isFavorite: boolean;
  isDefault: boolean;
  lastTestedAt: string | null;
  lastTestOk: boolean | null;
  lastTestError: string | null;
  lastLatencyMs: number | null;
  successCount: number;
  failureCount: number;
  successRate: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ModelCounts {
  all: number;
  free: number;
  paid: number;
  unknown: number;
}

export interface ProviderTestResult {
  ok: boolean;
  latencyMs: number;
  modelsEndpoint: boolean;
  protocol: string;
  modelCount?: number;
  error?: string;
  failureType?: string;
  status?: number;
}

export interface DiscoveredModelPreview {
  modelId: string;
  displayName: string;
  description: string;
  contextWindow: number | null;
  maxOutputTokens: number | null;
  capabilities: string[];
  priceStatus: PriceStatus;
  priceStatusLabel: string;
  pricing: { input?: number; output?: number; cached?: number; currency?: string; unit?: string } | null;
  pricingSource: string;
  isNew: boolean;
}

export interface SyncResult {
  providerId: number;
  discovered: number;
  added: number;
  updated: number;
  markedUnavailable: number;
  models: AiModel[];
  message: string;
}

export interface ModelTestResult {
  ok: boolean;
  latencyMs: number;
  model: string;
  text?: string;
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number };
  toolCalling?: boolean;
  error?: string;
  failureType?: string;
}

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

export interface RoutingPreview {
  profile: {
    taskType: string;
    complexity: number;
    needsVision: boolean;
    needsTools: boolean;
    needsLongContext: boolean;
    needsReasoning: boolean;
    preferFast: boolean;
    preferredCapabilities: string[];
    reason: string;
  };
  mode: RoutingMode;
  candidates: Array<{
    providerId: number;
    providerName: string;
    modelId: string;
    displayName: string;
    score: number;
    reasons: string[];
    priceStatus: PriceStatus;
    contextWindow: number | null;
  }>;
  blockedProviders: Array<{ providerId: number; state: string; failures: number }>;
}

export interface UsageSummary {
  totalRequests: number;
  successful: number;
  failed: number;
  failovers: number;
  tokens: { prompt: number; completion: number; total: number };
  cost: { total: number | null; currency: string; pricedRequests: number };
  avgLatencyMs: number | null;
  byProvider: Array<{ providerId: number | null; providerName: string; requests: number; tokens: number; failures: number; cost: number | null }>;
  byModel: Array<{ modelId: string; providerName: string; requests: number; tokens: number; avgLatency: number | null }>;
  daily: Array<{ day: string; requests: number; failures: number; tokens: number }>;
  availability: Array<{ providerId: number; providerName: string; successRate: number | null; state: string; lastError: string | null }>;
}

export interface ProviderInput {
  name: string;
  slug?: string;
  providerName?: string;
  description?: string;
  providerType?: 'cloud' | 'local' | 'gateway' | 'custom';
  protocol: ProviderProtocol;
  category?: string;
  status?: 'active' | 'disabled';
  isDefault?: boolean;
  displayOrder?: number;
  baseUrl: string;
  apiKey?: string;
  endpoints?: Record<string, string>;
  headers?: Record<string, string>;
  organizationId?: string;
  projectId?: string;
  timeoutMs?: number;
  maxRetries?: number;
  rateLimitRpm?: number;
}

export const aiPlatformApi = {
  listProviders: () => apiRequest<{ providers: AiProvider[] }>('/api/ai/providers'),
  createProvider: (input: ProviderInput) =>
    apiRequest<{ provider: AiProvider }>('/api/ai/providers', { method: 'POST', body: JSON.stringify(input) }),
  updateProvider: (id: number, input: Partial<ProviderInput>) =>
    apiRequest<{ provider: AiProvider }>(`/api/ai/providers/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  deleteProvider: (id: number) => apiRequest<{ deleted: boolean }>(`/api/ai/providers/${id}`, { method: 'DELETE' }),
  testProvider: (id: number) =>
    apiRequest<{ result: ProviderTestResult; provider: AiProvider }>(`/api/ai/providers/${id}/test`, { method: 'POST' }),
  resetProviderHealth: (id: number) =>
    apiRequest<{ reset: boolean }>(`/api/ai/providers/${id}/health/reset`, { method: 'POST' }),
  discoverModels: (id: number) =>
    apiRequest<{ discovered: number; newCount: number; models: DiscoveredModelPreview[]; source: string }>(
      `/api/ai/providers/${id}/models/discover`,
      { method: 'POST' }
    ),
  syncModels: (id: number) => apiRequest<SyncResult>(`/api/ai/providers/${id}/models/sync`, { method: 'POST' }),
  listModels: (params: { type?: ModelFilter; providerId?: number; q?: string; capability?: string; sort?: string } = {}) => {
    const search = new URLSearchParams();
    if (params.type) search.set('type', params.type);
    if (params.providerId) search.set('providerId', String(params.providerId));
    if (params.q) search.set('q', params.q);
    if (params.capability) search.set('capability', params.capability);
    if (params.sort) search.set('sort', params.sort);
    const query = search.toString();
    return apiRequest<{ models: AiModel[]; counts: ModelCounts; type: string }>(`/api/ai/models${query ? `?${query}` : ''}`);
  },
  updateModel: (id: number, patch: Record<string, unknown>) =>
    apiRequest<{ model: AiModel }>(`/api/ai/models/${id}`, { method: 'PUT', body: JSON.stringify(patch) }),
  deleteModel: (id: number) => apiRequest<{ deleted: boolean }>(`/api/ai/models/${id}`, { method: 'DELETE' }),
  testModel: (id: number, withTools = false) =>
    apiRequest<{ result: ModelTestResult; model: AiModel }>(`/api/ai/models/${id}/test`, {
      method: 'POST',
      body: JSON.stringify({ withTools }),
    }),
  addManualModel: (input: Record<string, unknown>) =>
    apiRequest<{ model: AiModel }>('/api/ai/models', { method: 'POST', body: JSON.stringify(input) }),
  getRouting: () => apiRequest<{ policy: RoutingPolicy; providers: AiProvider[]; counts: ModelCounts }>('/api/ai/routing'),
  saveRouting: (patch: Partial<RoutingPolicy>) =>
    apiRequest<{ policy: RoutingPolicy }>('/api/ai/routing', { method: 'PUT', body: JSON.stringify(patch) }),
  previewRouting: (input: { message: string; hasImages?: boolean; hasFiles?: boolean; mode?: RoutingMode }) =>
    apiRequest<RoutingPreview>('/api/ai/routing/preview', { method: 'POST', body: JSON.stringify(input) }),
  failoverLogs: (limit = 50) =>
    apiRequest<{ logs: Array<Record<string, unknown>> }>(`/api/ai/failover/logs?limit=${limit}`),
  usageSummary: (days = 30) =>
    apiRequest<{
      summary: UsageSummary;
      budget: { monthlyBudget: number | null; spentThisMonth: number | null; currency: string };
    }>(`/api/ai/usage/summary?days=${days}`),
};
