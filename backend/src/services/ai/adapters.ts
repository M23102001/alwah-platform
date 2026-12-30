import { joinUrl } from './ssrf';
import {
  ProviderError,
  classifyHttpStatus,
  type ChatRequest,
  type ChatResult,
  type ChatUsage,
  type DiscoveredModel,
  type LlmMessage,
  type LlmToolCall,
  type ModelPriceStatus,
  type ProviderProtocol,
} from './types';

export interface ProviderConfig {
  protocol: ProviderProtocol;
  baseUrl: string;
  apiKey: string;
  headers: Record<string, string>;
  endpoints: Record<string, string>;
  timeoutMs: number;
  organizationId?: string | null;
  projectId?: string | null;
}

type Fetcher = typeof fetch;

const DEFAULT_ENDPOINTS: Record<ProviderProtocol, Record<string, string>> = {
  openai: { chat: '/chat/completions', models: '/models' },
  anthropic: { chat: '/messages', models: '/models' },
  gemini: { chat: '/models/{model}:generateContent', models: '/models' },
  custom: {},
};

export function resolveEndpoint(config: Pick<ProviderConfig, 'protocol' | 'endpoints'>, key: string): string | undefined {
  const configured = config.endpoints?.[key];
  if (configured) return configured;
  return DEFAULT_ENDPOINTS[config.protocol]?.[key];
}

function authHeaders(config: ProviderConfig): Record<string, string> {
  const base: Record<string, string> = { 'Content-Type': 'application/json', ...config.headers };
  if (config.protocol === 'anthropic') {
    return {
      ...base,
      'x-api-key': config.apiKey,
      'anthropic-version': base['anthropic-version'] ?? '2023-06-01',
    };
  }
  if (config.protocol === 'gemini') return { ...base, 'x-goog-api-key': config.apiKey };
  return { ...base, Authorization: `Bearer ${config.apiKey}` };
}

function withOrgAndProject(config: ProviderConfig, headers: Record<string, string>): Record<string, string> {
  const next = { ...headers };
  if (config.organizationId) next['OpenAI-Organization'] = config.organizationId;
  if (config.projectId) next['OpenAI-Project'] = config.projectId;
  return next;
}

async function readError(response: Response): Promise<{ message: string; retryAfterMs?: number }> {
  const text = await response.text().catch(() => '');
  let message = text.slice(0, 400);
  try {
    const parsed = JSON.parse(text) as { error?: { message?: string } | string; message?: string };
    const inner = typeof parsed.error === 'string' ? parsed.error : parsed.error?.message;
    message = inner || parsed.message || message;
  } catch {
    /* keep raw text */
  }
  const retryAfter = response.headers.get('retry-after');
  const retryAfterMs = retryAfter ? Number(retryAfter) * 1000 : undefined;
  return { message: message || `HTTP ${response.status}`, retryAfterMs };
}

async function request(
  config: ProviderConfig,
  url: string,
  init: RequestInit,
  fetcher: Fetcher
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const response = await fetcher(url, { ...init, signal: controller.signal });
    if (!response.ok) {
      const { message, retryAfterMs } = await readError(response);
      throw new ProviderError(classifyHttpStatus(response.status), message, {
        status: response.status,
        retryAfterMs,
        providerMessage: message,
      });
    }
    return response;
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ProviderError('timeout', `انتهت مهلة الاتصال بالخدمة (${config.timeoutMs}ms)`);
    }
    throw new ProviderError('network', err instanceof Error ? err.message : 'تعذّر الوصول إلى الخدمة');
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ chat */

function openAiMessages(system: string | undefined, messages: LlmMessage[]) {
  const output: Array<Record<string, unknown>> = [];
  if (system) output.push({ role: 'system', content: system });
  for (const message of messages) {
    if (message.role === 'tool') {
      output.push({ role: 'tool', tool_call_id: message.toolCallId, name: message.name, content: message.content });
      continue;
    }
    if (message.role === 'assistant' && message.toolCalls?.length) {
      output.push({
        role: 'assistant',
        content: message.content || null,
        tool_calls: message.toolCalls.map((call) => ({
          id: call.id,
          type: 'function',
          function: { name: call.name, arguments: JSON.stringify(call.args ?? {}) },
        })),
      });
      continue;
    }
    output.push({ role: message.role, content: message.content });
  }
  return output;
}

function anthropicMessages(messages: LlmMessage[]) {
  const output: Array<Record<string, unknown>> = [];
  for (const message of messages) {
    if (message.role === 'tool') {
      output.push({
        role: 'user',
        content: [
          { type: 'tool_result', tool_use_id: message.toolCallId, content: message.content },
        ],
      });
      continue;
    }
    if (message.role === 'assistant' && message.toolCalls?.length) {
      const blocks: Array<Record<string, unknown>> = [];
      if (message.content) blocks.push({ type: 'text', text: message.content });
      for (const call of message.toolCalls) {
        blocks.push({ type: 'tool_use', id: call.id, name: call.name, input: call.args ?? {} });
      }
      output.push({ role: 'assistant', content: blocks });
      continue;
    }
    output.push({ role: message.role === 'assistant' ? 'assistant' : 'user', content: message.content });
  }
  return output;
}

function geminiContents(messages: LlmMessage[]) {
  const output: Array<Record<string, unknown>> = [];
  for (const message of messages) {
    if (message.role === 'tool') {
      output.push({
        role: 'user',
        parts: [{ functionResponse: { name: message.name ?? 'tool', response: { result: message.content } } }],
      });
      continue;
    }
    if (message.role === 'assistant' && message.toolCalls?.length) {
      const parts: Array<Record<string, unknown>> = [];
      if (message.content) parts.push({ text: message.content });
      for (const call of message.toolCalls) parts.push({ functionCall: { name: call.name, args: call.args ?? {} } });
      output.push({ role: 'model', parts });
      continue;
    }
    output.push({ role: message.role === 'assistant' ? 'model' : 'user', parts: [{ text: message.content }] });
  }
  return output;
}

function emptyUsage(): ChatUsage {
  return { promptTokens: 0, completionTokens: 0, totalTokens: 0 };
}

export async function chatCompletion(
  config: ProviderConfig,
  request_: ChatRequest,
  fetcher: Fetcher = fetch
): Promise<ChatResult> {
  const endpoint = resolveEndpoint(config, 'chat');
  if (!endpoint) throw new ProviderError('unsupported', 'الخدمة لا تدعم المحادثة');

  if (config.protocol === 'anthropic') {
    const url = joinUrl(config.baseUrl, endpoint);
    const body: Record<string, unknown> = {
      model: request_.model,
      max_tokens: request_.maxTokens ?? 1600,
      messages: anthropicMessages(request_.messages),
    };
    if (request_.system) body.system = request_.system;
    if (request_.temperature !== undefined) body.temperature = request_.temperature;
    if (request_.tools?.length) {
      body.tools = request_.tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        input_schema: tool.parameters,
      }));
    }
    const response = await request(
      config,
      url,
      { method: 'POST', headers: withOrgAndProject(config, authHeaders(config)), body: JSON.stringify(body) },
      fetcher
    );
    const payload = (await response.json()) as {
      content?: Array<{ type: string; text?: string; id?: string; name?: string; input?: Record<string, unknown> }>;
      usage?: { input_tokens?: number; output_tokens?: number };
      stop_reason?: string;
    };
    const text = (payload.content ?? [])
      .filter((block) => block.type === 'text')
      .map((block) => block.text ?? '')
      .join('\n')
      .trim();
    const toolCalls: LlmToolCall[] = (payload.content ?? [])
      .filter((block) => block.type === 'tool_use')
      .map((block) => ({ id: block.id ?? `call_${Math.random().toString(36).slice(2)}`, name: block.name ?? '', args: block.input ?? {} }));
    return {
      text,
      toolCalls,
      usage: {
        promptTokens: payload.usage?.input_tokens ?? 0,
        completionTokens: payload.usage?.output_tokens ?? 0,
        totalTokens: (payload.usage?.input_tokens ?? 0) + (payload.usage?.output_tokens ?? 0),
      },
      finishReason: payload.stop_reason ?? 'stop',
    };
  }

  if (config.protocol === 'gemini') {
    const url = joinUrl(config.baseUrl, endpoint.replace('{model}', encodeURIComponent(request_.model)));
    const body: Record<string, unknown> = { contents: geminiContents(request_.messages) };
    if (request_.system) body.system_instruction = { parts: [{ text: request_.system }] };
    if (request_.tools?.length) {
      body.tools = [
        {
          functionDeclarations: request_.tools.map((tool) => ({
            name: tool.name,
            description: tool.description,
            parameters: tool.parameters,
          })),
        },
      ];
    }
    body.generationConfig = {
      temperature: request_.temperature ?? 0.35,
      maxOutputTokens: request_.maxTokens ?? 1600,
    };
    const response = await request(
      config,
      url,
      { method: 'POST', headers: withOrgAndProject(config, authHeaders(config)), body: JSON.stringify(body) },
      fetcher
    );
    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; functionCall?: { name?: string; args?: Record<string, unknown> } }> };
        finishReason?: string;
      }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number };
    };
    const parts = payload.candidates?.[0]?.content?.parts ?? [];
    return {
      text: parts.map((part) => part.text ?? '').join('').trim(),
      toolCalls: parts
        .filter((part) => part.functionCall?.name)
        .map((part, index) => ({
          id: `call_${index}`,
          name: part.functionCall?.name ?? '',
          args: part.functionCall?.args ?? {},
        })),
      usage: {
        promptTokens: payload.usageMetadata?.promptTokenCount ?? 0,
        completionTokens: payload.usageMetadata?.candidatesTokenCount ?? 0,
        totalTokens: payload.usageMetadata?.totalTokenCount ?? 0,
      },
      finishReason: payload.candidates?.[0]?.finishReason ?? 'stop',
    };
  }

  // openai + custom
  const url = joinUrl(config.baseUrl, endpoint);
  const body: Record<string, unknown> = {
    model: request_.model,
    messages: openAiMessages(request_.system, request_.messages),
    temperature: request_.temperature ?? 0.35,
    max_tokens: request_.maxTokens ?? 1600,
  };
  if (request_.tools?.length) {
    body.tools = request_.tools.map((tool) => ({
      type: 'function',
      function: { name: tool.name, description: tool.description, parameters: tool.parameters },
    }));
    body.tool_choice = 'auto';
  }
  const response = await request(
    config,
    url,
    { method: 'POST', headers: withOrgAndProject(config, authHeaders(config)), body: JSON.stringify(body) },
    fetcher
  );
  const payload = (await response.json()) as {
    choices?: Array<{
      message?: { content?: string | null; tool_calls?: Array<{ id?: string; function?: { name?: string; arguments?: string } }> };
      finish_reason?: string;
    }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  };
  const choice = payload.choices?.[0];
  const toolCalls: LlmToolCall[] = (choice?.message?.tool_calls ?? []).map((call, index) => {
    let args: Record<string, unknown> = {};
    try {
      args = call.function?.arguments ? (JSON.parse(call.function.arguments) as Record<string, unknown>) : {};
    } catch {
      args = { _raw: call.function?.arguments };
    }
    return { id: call.id ?? `call_${index}`, name: call.function?.name ?? '', args };
  });
  const usage = payload.usage
    ? {
        promptTokens: payload.usage.prompt_tokens ?? 0,
        completionTokens: payload.usage.completion_tokens ?? 0,
        totalTokens: payload.usage.total_tokens ?? 0,
      }
    : emptyUsage();
  return {
    text: (choice?.message?.content ?? '').trim(),
    toolCalls,
    usage,
    finishReason: choice?.finish_reason ?? 'stop',
  };
}

/* ------------------------------------------------------------ discovery */

const CAPABILITY_HINTS: Array<{ capability: string; pattern: RegExp }> = [
  { capability: 'vision', pattern: /(vision|4o|omni|llava|pixtral|gemini-[\d.]+-(pro|flash)|claude-3|claude-sonnet-4|claude-opus-4)/i },
  { capability: 'reasoning', pattern: /(o1|o3|o4|reason|thinking|deepseek-r1|qwq)/i },
  { capability: 'coding', pattern: /(code|coder|starcoder|codestral|devstral)/i },
  { capability: 'embedding', pattern: /embed/i },
  { capability: 'image_generation', pattern: /(dall-e|imagen|flux|stable-diffusion|gpt-image)/i },
  { capability: 'audio', pattern: /(whisper|tts|audio|realtime)/i },
];

/** Declared capabilities win; these hints only fill gaps and are labelled as inferred in raw_json. */
export function inferCapabilities(modelId: string): string[] {
  const found = new Set<string>();
  for (const hint of CAPABILITY_HINTS) if (hint.pattern.test(modelId)) found.add(hint.capability);
  if (!/embed/i.test(modelId)) {
    found.add('chat');
    found.add('tools');
  }
  return [...found];
}

export function classifyPricing(pricing?: { input?: number; output?: number }, source = 'none'): ModelPriceStatus {
  if (!pricing || source === 'none') return 'unknown';
  const input = pricing.input;
  const output = pricing.output;
  if (input === undefined && output === undefined) return 'unknown';
  if ((input ?? 0) === 0 && (output ?? 0) === 0) return 'free';
  return 'paid';
}

function num(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

function openRouterPricing(raw: Record<string, unknown>): DiscoveredModel['pricing'] {
  const pricing = raw.pricing as Record<string, unknown> | undefined;
  if (!pricing) return undefined;
  const perTokenInput = num(pricing.prompt);
  const perTokenOutput = num(pricing.completion);
  const perTokenCached = num(pricing.input_cache_read);
  const toMillion = (value: number | undefined) => (value === undefined ? undefined : Math.round(value * 1_000_000 * 1_000_000) / 1_000_000);
  return {
    input: toMillion(perTokenInput),
    output: toMillion(perTokenOutput),
    cached: toMillion(perTokenCached),
    currency: 'USD',
    unit: 'per_1m_tokens',
  };
}

export async function listModels(config: ProviderConfig, fetcher: Fetcher = fetch): Promise<DiscoveredModel[]> {
  const endpoint = resolveEndpoint(config, 'models');
  if (!endpoint) throw new ProviderError('unsupported', 'الخدمة لا توفر نقطة اكتشاف نماذج');
  const url = joinUrl(config.baseUrl, endpoint);
  const response = await request(
    config,
    url,
    { method: 'GET', headers: withOrgAndProject(config, authHeaders(config)) },
    fetcher
  );
  const payload = (await response.json()) as Record<string, unknown>;

  if (config.protocol === 'gemini') {
    const models = (payload.models as Array<Record<string, unknown>> | undefined) ?? [];
    return models.map((model) => {
      const rawName = String(model.name ?? '');
      const modelId = rawName.replace(/^models\//, '');
      const methods = (model.supportedGenerationMethods as string[] | undefined) ?? [];
      const capabilities = new Set<string>();
      if (methods.includes('generateContent')) {
        capabilities.add('chat');
        capabilities.add('tools');
      }
      if (methods.includes('embedContent')) capabilities.add('embedding');
      return {
        modelId,
        displayName: (model.displayName as string | undefined) ?? modelId,
        description: (model.description as string | undefined) ?? '',
        contextWindow: num(model.inputTokenLimit),
        maxOutputTokens: num(model.outputTokenLimit),
        capabilities: [...capabilities],
        priceStatus: 'unknown' as ModelPriceStatus,
        pricingSource: 'provider_api_no_pricing',
        status: 'available' as const,
        raw: model,
      };
    });
  }

  const data = (payload.data as Array<Record<string, unknown>> | undefined) ?? [];
  const isOpenRouter = /openrouter\.ai/i.test(config.baseUrl);
  return data.map((model) => {
    const modelId = String(model.id ?? '');
    const declaredCapabilities = new Set<string>();
    const architecture = model.architecture as { input_modalities?: string[]; output_modalities?: string[] } | undefined;
    if (architecture?.input_modalities?.includes('image')) declaredCapabilities.add('vision');
    if (architecture?.output_modalities?.includes('image')) declaredCapabilities.add('image_generation');
    if (architecture?.output_modalities?.includes('audio')) declaredCapabilities.add('audio');
    const capabilities = declaredCapabilities.size > 0 ? [...declaredCapabilities] : inferCapabilities(modelId);
    // Any provider that returns explicit pricing is trusted; absence stays "unknown" — never invented.
    const pricing = openRouterPricing(model);
    const pricingSource = pricing ? (isOpenRouter ? 'openrouter_api' : 'provider_api') : 'none';
    const priceStatus: ModelPriceStatus = modelId.endsWith(':free')
      ? 'free'
      : classifyPricing(pricing, pricingSource);
    const topProvider = model.top_provider as { max_completion_tokens?: number } | undefined;
    return {
      modelId,
      displayName: (model.name as string | undefined) ?? (model.display_name as string | undefined) ?? modelId,
      description: (model.description as string | undefined) ?? '',
      contextWindow: num(model.context_length) ?? num(model.context_window),
      maxOutputTokens: num(topProvider?.max_completion_tokens),
      capabilities,
      pricing,
      priceStatus,
      pricingSource: pricingSource === 'none' ? 'provider_api_no_pricing' : pricingSource,
      status: 'available' as const,
      raw: model,
    };
  });
}

export interface PingResult {
  ok: boolean;
  latencyMs: number;
  modelsEndpoint: boolean;
  protocol: ProviderProtocol;
  modelCount?: number;
  error?: string;
  failureType?: string;
  status?: number;
}

/** Connectivity test: authentication + reachability + models endpoint, never a fake success. */
export async function pingProvider(config: ProviderConfig, fetcher: Fetcher = fetch): Promise<PingResult> {
  const started = Date.now();
  try {
    const models = await listModels(config, fetcher);
    return {
      ok: true,
      latencyMs: Date.now() - started,
      modelsEndpoint: true,
      protocol: config.protocol,
      modelCount: models.length,
    };
  } catch (err) {
    const failure = err as ProviderError;
    return {
      ok: false,
      latencyMs: Date.now() - started,
      modelsEndpoint: false,
      protocol: config.protocol,
      error: failure.message ?? String(err),
      failureType: failure.type ?? 'unknown',
      status: failure.status,
    };
  }
}
