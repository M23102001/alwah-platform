export type ProviderProtocol = 'openai' | 'anthropic' | 'gemini' | 'custom';

export type ProviderStatus = 'active' | 'disabled' | 'auth_failed' | 'rate_limited' | 'unavailable';

export type ModelPriceStatus = 'free' | 'free_limited' | 'free_trial' | 'free_plan' | 'paid' | 'unknown';

export type ModelStatus = 'new' | 'available' | 'unavailable' | 'deprecated' | 'unknown';

export type FailureType =
  | 'timeout'
  | 'network'
  | 'rate_limit'
  | 'server'
  | 'auth'
  | 'invalid_request'
  | 'not_found'
  | 'unsupported'
  | 'context_limit'
  | 'unknown';

export interface LlmToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  toolCalls?: LlmToolCall[];
  toolCallId?: string;
  name?: string;
}

export interface LlmToolDeclaration {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface ChatRequest {
  model: string;
  system?: string;
  messages: LlmMessage[];
  tools?: LlmToolDeclaration[];
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
}

export interface ChatUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface ChatResult {
  text: string;
  toolCalls: LlmToolCall[];
  usage: ChatUsage;
  finishReason: string;
}

export interface DiscoveredModel {
  modelId: string;
  displayName?: string;
  description?: string;
  contextWindow?: number;
  maxOutputTokens?: number;
  capabilities: string[];
  pricing?: { input?: number; output?: number; cached?: number; currency?: string; unit?: string };
  priceStatus?: ModelPriceStatus;
  pricingSource?: string;
  status?: ModelStatus;
  raw: unknown;
}

export class ProviderError extends Error {
  type: FailureType;
  status?: number;
  retryAfterMs?: number;
  providerMessage?: string;

  constructor(
    type: FailureType,
    message: string,
    options: { status?: number; retryAfterMs?: number; providerMessage?: string } = {}
  ) {
    super(message);
    this.name = 'ProviderError';
    this.type = type;
    this.status = options.status;
    this.retryAfterMs = options.retryAfterMs;
    this.providerMessage = options.providerMessage;
  }
}

/** Failover is pointless for these — the request or the credentials are wrong. */
export const NON_FAILOVER_FAILURES: FailureType[] = ['auth', 'invalid_request', 'unsupported'];

export function isFailoverWorthy(type: FailureType): boolean {
  return !NON_FAILOVER_FAILURES.includes(type);
}

export function classifyHttpStatus(status: number): FailureType {
  if (status === 401 || status === 403) return 'auth';
  if (status === 404) return 'not_found';
  if (status === 408) return 'timeout';
  if (status === 413) return 'context_limit';
  if (status === 429) return 'rate_limit';
  if (status === 400 || status === 422) return 'invalid_request';
  if (status >= 500) return 'server';
  return 'unknown';
}

export function normalizeFailure(err: unknown): FailureType {
  if (err instanceof ProviderError) return err.type;
  const message = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  if (message.includes('abort') || message.includes('timeout')) return 'timeout';
  if (message.includes('fetch') || message.includes('network') || message.includes('connect')) return 'network';
  if (message.includes('context') && message.includes('length')) return 'context_limit';
  return 'unknown';
}
