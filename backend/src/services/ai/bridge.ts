import { executeWithFailover, type AiEnv } from './orchestrator';
import type { LlmMessage, LlmToolCall, LlmToolDeclaration } from './types';

/** Structural mirror of the agent engine's Gemini payloads — kept local to avoid a cycle. */
export interface BridgePart {
  text?: string;
  functionCall?: { name?: string; args?: Record<string, unknown> };
  functionResponse?: { name: string; response: Record<string, unknown> };
}

export interface BridgeContent {
  role: 'user' | 'model';
  parts: BridgePart[];
}

export interface BridgeTool {
  name: string;
  description: string;
  parameters?: Record<string, unknown>;
}

function toJsonSchema(parameters: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!parameters) return { type: 'object', properties: {} };
  const convert = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(convert);
    if (!node || typeof node !== 'object') return node;
    const source = node as Record<string, unknown>;
    const output: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(source)) {
      if (key === 'type' && typeof value === 'string') {
        output.type = value.toLowerCase();
        continue;
      }
      output[key] = convert(value);
    }
    return output;
  };
  return convert(parameters) as Record<string, unknown>;
}

export function contentsToMessages(contents: BridgeContent[]): LlmMessage[] {
  const messages: LlmMessage[] = [];
  for (const content of contents) {
    if (content.role === 'model') {
      const text = content.parts.map((part) => part.text ?? '').join('').trim();
      const toolCalls: LlmToolCall[] = content.parts
        .filter((part) => part.functionCall?.name)
        .map((part, index) => ({
          id: `call_${messages.length}_${index}`,
          name: part.functionCall?.name ?? '',
          args: part.functionCall?.args ?? {},
        }));
      messages.push({ role: 'assistant', content: text, toolCalls: toolCalls.length > 0 ? toolCalls : undefined });
      continue;
    }
    const toolResponses = content.parts.filter((part) => part.functionResponse);
    if (toolResponses.length > 0) {
      for (const part of toolResponses) {
        messages.push({
          role: 'tool',
          name: part.functionResponse?.name ?? 'tool',
          toolCallId: `call_${messages.length - 1}_0`,
          content: JSON.stringify(part.functionResponse?.response ?? {}),
        });
      }
      const leftover = content.parts.filter((part) => part.text).map((part) => part.text ?? '').join('').trim();
      if (leftover) messages.push({ role: 'user', content: leftover });
      continue;
    }
    messages.push({ role: 'user', content: content.parts.map((part) => part.text ?? '').join('').trim() });
  }
  return messages;
}

/**
 * Runs one agent turn through the orchestrator (routing + failover) and maps the answer back into
 * the engine's part shape. Returns null when no provider is configured so the caller can use the
 * built-in Gemini key.
 */
export async function callAgentModel(
  env: AiEnv,
  input: {
    system: string;
    contents: BridgeContent[];
    tools?: BridgeTool[];
    userId?: number;
    conversationId?: string;
    forceText?: boolean;
  }
): Promise<{ parts: BridgePart[]; providerName: string; modelId: string; failovers: number } | null> {
  const declarations: LlmToolDeclaration[] = (input.tools ?? []).map((tool) => ({
    name: tool.name,
    description: tool.description,
    parameters: toJsonSchema(tool.parameters),
  }));

  const lastUser = [...input.contents].reverse().find((content) => content.role === 'user');
  const message = lastUser?.parts.map((part) => part.text ?? '').join(' ') ?? '';

  try {
    const result = await executeWithFailover(env, {
      message,
      messages: contentsToMessages(input.contents),
      system: input.system,
      tools: input.forceText ? undefined : declarations,
      userId: input.userId,
      conversationId: input.conversationId,
      hasFiles: declarations.length > 0,
    });

    const parts: BridgePart[] = [];
    if (result.text) parts.push({ text: result.text });
    for (const call of result.toolCalls) {
      parts.push({ functionCall: { name: call.name, args: call.args } });
    }
    return { parts, providerName: result.providerName, modelId: result.modelId, failovers: result.failovers };
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === 'NO_MODEL_AVAILABLE' || code === 'NO_CANDIDATE') return null;
    throw err;
  }
}
