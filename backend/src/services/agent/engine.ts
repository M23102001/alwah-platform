import type { AuthUser } from '../../types/env';
import { AGENT_TOOLS, describeToolCall, getTool, normalizeArabic, type AgentLang, type ToolPreviewRow } from './tools';
import { sanitizeBlocks, type GenUiNode } from '../genui/blocks';
import { VisionNotConfiguredError, extractAttachmentText, type AgentAttachment } from './vision';
import { callAgentModel } from '../ai/bridge';

const GEMINI_MODEL = 'gemini-2.5-flash';
const MAX_TOOL_ROUNDS = 5;
const MAX_REPEATED_CALLS = 2;

/** Deterministic key for a tool call so identical repeats collapse, whatever the key order. */
function callKey(name: string, args: Record<string, unknown>): string {
  const stable = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(stable);
    if (value && typeof value === 'object') {
      return Object.keys(value as Record<string, unknown>)
        .sort()
        .reduce<Record<string, unknown>>((acc, property) => {
          acc[property] = stable((value as Record<string, unknown>)[property]);
          return acc;
        }, {});
    }
    return value;
  };
  return `${name}:${JSON.stringify(stable(args))}`;
}

export interface HistoryTurn {
  role: 'user' | 'model';
  text: string;
}

export type AgentEvent =
  | { type: 'start'; run_id: string; provider: string }
  | { type: 'plan'; steps: Array<{ id: string; title: string }> }
  | {
      type: 'step';
      id: string;
      title: string;
      status: 'running' | 'done' | 'error';
      detail?: string;
      icon?: string;
      preview?: ToolPreviewRow[];
      output?: string;
      duration_ms?: number;
    }
  | { type: 'ui'; id: string; source: 'tool' | 'model'; blocks: GenUiNode[] }
  | { type: 'suggestions'; items: string[] }
  | { type: 'delta'; text: string }
  | { type: 'done'; text: string; provider: string }
  | { type: 'error'; message: string };

export interface RunAgentParams {
  db: D1Database;
  user: AuthUser;
  lang: AgentLang;
  mode: string;
  message: string;
  history: HistoryTurn[];
  attachments: AgentAttachment[];
  geminiApiKey?: string;
  workersAi?: Ai;
  aiEnv?: { DB: D1Database; AI_SECRET_KEY?: string; JWT_SECRET?: string };
  emit: (event: AgentEvent) => void;
}

const MODE_RULES: Record<string, string> = {
  qa: 'أجب بدقة علمية وتربوية واضحة ومبسطة، واذكر المصادر المعتمدة عند الاستشهاد بالتفسير أو التجويد.',
  coach:
    'وضع مدرّس الحفظ الذكي: قسّم المقطع لوحدات، استخدم التلميحات والربط الذهني، ولا تكشف الإجابة كاملة في الاختبار.',
  tafsir:
    'وضع التفسير: نظّم الإجابة (نص الآية، المفردات، التفسير من المصادر المعتمدة، الهدايات، سؤال تدبر). لا تخترع أسباب نزول.',
  mutashabihat:
    'وضع المتشابهات: وضّح الفروق اللفظية الدقيقة، سبب اختلاف السياق، ورابط التثبيت، ثم اختبر الطالب بسؤال قصير.',
  kids:
    'وضع الأطفال والأعاجم: جمل قصيرة، أسلوب مرح مشجّع، تشكيل كامل، ونطق مبسط عند الحاجة.',
  analyst:
    'وضع محلل الأكاديمية: استخدم الأدوات لجلب الأرقام الحقيقية، ثم استخرج مؤشرات وملاحظات وتوصيات تنفيذية.',
};

function systemPrompt(lang: AgentLang, mode: string, user: AuthUser): string {
  return [
    'أنت "وكيل أَلْوَاح الذكي" (Alwah AI Agent) — وكيل تنفيذي داخل منصة إدارة أكاديمية تحفيظ قرآن.',
    `المستخدم الحالي: ${user.name} بدور (${user.role}).`,
    'أنت لا تجيب من الخيال: كل رقم أو اسم طالب أو بيانات مالية يجب أن يأتي من تنفيذ أداة (tool).',
    'قاعدة العملية (Operation): كل أداة تستدعيها تظهر للمستخدم كـ"عملية" في واجهة المحادثة.',
    'ابدأ دائماً باستدعاء update_plan لتنشر خطة من 2 إلى 5 خطوات قصيرة بصياغتك أنت (عنوان كل عملية بالعربية ما لم يكن لغة المستخدم إنجليزية).',
    'قبل كل استدعاء أداة اكتب سطراً واحداً قصيراً جداً (بدون تنسيق) يصف العملية التي تنفذها الآن؛ سيُستخدم هذا السطر كاسم العملية المعروض.',
    'بعد انتهاء الأدوات اكتب الإجابة النهائية بصيغة Markdown منظمة: عنوان قصير، نقاط مرقّمة عند الحاجة، جداول بسيطة عند وجود بيانات، ثم "الخطوة التالية" بسطر أو سطرين.',
    'الواجهة تولّد بطاقات ورسوم وجداول تلقائياً من نتائج الأدوات، فلا تُكرّر الأرقام في نصك؛ اكتفِ بالتحليل والتوصية.',
    'عندما يكون العرض البصري أنفع من النص (مقارنة، لوحة مؤشرات، جدول مخصص، خطة، نموذج إدخال) استدعِ أداة render_ui مرة واحدة بكتلة JSON صحيحة، ثم اكتب سطراً توضيحياً قصيراً.',
    'أنواع الكتل المسموحة في render_ui: heading, text, kpi, bar, donut, line, table, timeline, checklist, progress, callout, cards, tabs, kv, code, actions, form. لا تكتب HTML أو JavaScript إطلاقاً.',
    'لا تفتِ بأحكام شرعية مستقلة، ولا تخترع أسباب نزول أو أحاديث، ولا تمنح إجازات.',
    MODE_RULES[mode] ?? MODE_RULES.qa ?? '',
    lang === 'en' ? 'Answer in clear English, keep Arabic Quranic text with full tashkeel.' : 'أجب بالعربية الفصحى الميسّرة مع تشكيل الآيات.',
  ]
    .filter(Boolean)
    .join('\n');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function streamText(text: string, emit: (event: AgentEvent) => void): Promise<void> {
  const chunk = 16;
  for (let i = 0; i < text.length; i += chunk) {
    emit({ type: 'delta', text: text.slice(i, i + chunk) });
    await sleep(10);
  }
}

interface GeminiPart {
  text?: string;
  functionCall?: { name?: string; args?: Record<string, unknown> };
  functionResponse?: { name: string; response: Record<string, unknown> };
}

interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiPart[];
}

interface GeminiPayload {
  candidates?: Array<{
    content?: { parts?: GeminiPart[] };
    finishReason?: string;
  }>;
  error?: { message?: string };
}

const UPDATE_PLAN_DECLARATION = {
  name: 'update_plan',
  description:
    'Publish the operation plan (2-5 short steps) that will be shown to the user. Call this once at the beginning.',
  parameters: {
    type: 'OBJECT',
    properties: {
      steps: {
        type: 'ARRAY',
        items: { type: 'STRING' },
        description: 'Short, human readable operation titles in the user language',
      },
    },
    required: ['steps'],
  },
};

const RENDER_UI_DECLARATION = {
  name: 'render_ui',
  description:
    'Render a declarative UI (cards, KPI grid, charts, tables, timelines, forms) inside the conversation. Send blocks_json: a JSON array of node objects, e.g. [{"type":"kpi","items":[{"label":"Students","value":"120"}]}]. Never send HTML/JS. Use it when a visual answer is clearer than prose.',
  parameters: {
    type: 'OBJECT',
    properties: {
      blocks_json: {
        type: 'STRING',
        description: 'JSON array of UI nodes (validated server-side; invalid nodes are dropped).',
      },
    },
    required: ['blocks_json'],
  },
};

async function callGemini(
  apiKey: string,
  system: string,
  contents: GeminiContent[],
  temperature = 0.35,
  forceText = false
): Promise<GeminiPart[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 40_000);
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: system }] },
          contents,
          tools: [
            {
              functionDeclarations: [
                UPDATE_PLAN_DECLARATION,
                RENDER_UI_DECLARATION,
                ...AGENT_TOOLS.map((tool) => ({
                  name: tool.name,
                  description: tool.description,
                  parameters: tool.parameters,
                })),
              ],
            },
          ],
          tool_config: { function_calling_config: { mode: forceText ? 'NONE' : 'AUTO' } },
          generationConfig: { temperature, maxOutputTokens: 1600 },
        }),
        signal: controller.signal,
      }
    );
    const payload = (await response.json().catch(() => null)) as GeminiPayload | null;
    if (!response.ok) {
      throw new Error(payload?.error?.message ?? `gemini_failed_${response.status}`);
    }
    return payload?.candidates?.[0]?.content?.parts ?? [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Prefers the multi-provider orchestrator (routing + failover). Falls back to the built-in Gemini
 * key when no provider/model is configured, so existing deployments keep working.
 */
async function callModel(
  params: RunAgentParams,
  system: string,
  contents: GeminiContent[],
  temperature = 0.35,
  forceText = false,
  trace: { provider?: string } = {}
): Promise<GeminiPart[]> {
  if (params.aiEnv) {
    try {
      const routed = await callAgentModel(params.aiEnv, {
        system,
        contents,
        tools: AGENT_TOOLS.map((tool) => ({ name: tool.name, description: tool.description, parameters: tool.parameters })),
        userId: params.user.id,
        forceText,
      });
      if (routed) {
        trace.provider = routed.providerName;
        if (routed.failovers > 0) {
          params.emit({
            type: 'step',
            id: 'failover',
            title: params.lang === 'en' ? 'Switched to a backup model' : 'تم التحويل إلى نموذج بديل',
            status: 'done',
            detail: `${routed.providerName} · ${routed.modelId}`,
          });
        }
        return routed.parts as GeminiPart[];
      }
    } catch (err) {
      if (!params.geminiApiKey) throw err;
    }
  }
  if (!params.geminiApiKey) throw new Error('missing_key');
  trace.provider = 'gemini';
  return callGemini(params.geminiApiKey, system, contents, temperature, forceText);
}

interface PreparedAttachments {
  contextBlock: string;
  ocrText: string;
  files: Array<{ name: string; text: string }>;
}

async function prepareAttachments(params: RunAgentParams): Promise<PreparedAttachments> {
  const { attachments, lang, emit } = params;
  if (attachments.length === 0) return { contextBlock: '', ocrText: '', files: [] };

  const files: Array<{ name: string; text: string }> = [];
  let index = 0;
  for (const attachment of attachments) {
    index += 1;
    const id = `att-${index}`;
    const kindLabel =
      attachment.kind === 'image' ? (lang === 'en' ? 'image' : 'الصورة') : lang === 'en' ? 'file' : 'الملف';
    const title =
      lang === 'en'
        ? `Reading ${kindLabel}: ${attachment.name}${attachment.kind === 'text' ? '' : ' (OCR)'}`
        : `قراءة ${kindLabel}: ${attachment.name}${attachment.kind === 'text' ? '' : ' (OCR)'}`;
    emit({ type: 'step', id, title, status: 'running', icon: attachment.kind === 'image' ? 'image' : 'file' });
    const startedAt = Date.now();
    try {
      const extraction = await extractAttachmentText(attachment, {
        apiKey: params.geminiApiKey,
        ai: params.workersAi,
        lang,
      });
      const text = extraction.text.trim();
      files.push({ name: attachment.name, text });
      emit({
        type: 'step',
        id,
        title,
        status: 'done',
        detail:
          lang === 'en'
            ? `${text.length} characters extracted via ${extraction.provider === 'browser' ? 'browser OCR' : extraction.provider}`
            : `تم استخراج ${text.length} حرفاً عبر ${
                extraction.provider === 'gemini'
                  ? 'Gemini Vision'
                  : extraction.provider === 'inline'
                  ? 'قراءة مباشرة'
                  : extraction.provider === 'browser'
                  ? 'OCR في المتصفح'
                  : 'Workers AI'
              }`,
        duration_ms: Date.now() - startedAt,
      });
    } catch (err) {
      const notConfigured = err instanceof VisionNotConfiguredError;
      const message = notConfigured
        ? lang === 'en'
          ? 'Attached — text extraction needs an OCR engine (GEMINI_API_KEY)'
          : 'تم استلام المرفق — استخراج النص يحتاج محرك OCR (GEMINI_API_KEY)'
        : err instanceof Error
        ? err.message
        : String(err);
      emit({
        type: 'step',
        id,
        title,
        status: notConfigured ? 'done' : 'error',
        detail: message,
        duration_ms: Date.now() - startedAt,
      });
    }
  }

  const usable = files.filter((f) => f.text);
  const contextBlock = usable.length
    ? [
        '### مرفقات المستخدم (نص مستخرج بالكامل)',
        ...usable.map((f) => `#### الملف: ${f.name}\n${f.text.slice(0, 6000)}`),
      ].join('\n\n')
    : '';

  return { contextBlock, ocrText: usable.map((f) => f.text).join('\n\n'), files };
}

function buildUserMessage(message: string, prepared: PreparedAttachments): string {
  if (!prepared.contextBlock) return message;
  return `${message}\n\n${prepared.contextBlock}`;
}

interface AgentRunResult {
  text: string;
  provider: string;
  suggestions?: string[];
}

async function runGeminiAgent(params: RunAgentParams, userMessage: string): Promise<AgentRunResult> {
  const { emit, lang } = params;
  if (!params.geminiApiKey && !params.aiEnv) throw new Error('missing_key');

  const system = systemPrompt(lang, params.mode, params.user);
  const contents: GeminiContent[] = [
    ...params.history.slice(-8).map((turn) => ({ role: turn.role, parts: [{ text: turn.text }] })),
    { role: 'user' as const, parts: [{ text: userMessage }] },
  ];

  const trace: { provider?: string } = {};
  const completedCalls = new Map<string, string>();
  const renderedUi = new Set<string>();
  let repeatedCalls = 0;
  let stopAfterRound = false;
  let operationSeq = 0;
  let uiSeq = 0;
  let finalText = '';
  let executed = 0;
  const executedTools: string[] = [];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    const parts = await callModel(params, system, contents, 0.35, false, trace);
    const preamble = parts
      .filter((p) => typeof p.text === 'string')
      .map((p) => p.text ?? '')
      .join('\n')
      .trim();
    const calls = parts.filter((p) => p.functionCall?.name);

    if (calls.length === 0) {
      finalText = preamble;
      break;
    }

    contents.push({ role: 'model', parts });
    const responses: GeminiPart[] = [];

    for (const [callIndex, call] of calls.entries()) {
      const name = call.functionCall?.name ?? '';
      const args = call.functionCall?.args ?? {};

      if (name === 'update_plan') {
        const rawSteps = Array.isArray(args.steps) ? (args.steps as unknown[]) : [];
        const steps = rawSteps.map((s) => String(s).trim()).filter(Boolean).slice(0, 6);
        if (steps.length > 0) {
          emit({ type: 'plan', steps: steps.map((title, i) => ({ id: `plan-${i}`, title })) });
        }
        responses.push({ functionResponse: { name, response: { result: 'plan published to the user' } } });
        continue;
      }

      if (name === 'render_ui') {
        const raw = typeof args.blocks_json === 'string' ? args.blocks_json : '';
        if (raw && renderedUi.has(raw)) {
          responses.push({
            functionResponse: { name, response: { result: 'already rendered to the user; write the final answer now' } },
          });
          continue;
        }
        let parsed: unknown = [];
        try {
          parsed = JSON.parse(raw);
        } catch {
          parsed = [];
        }
        const { blocks, dropped } = sanitizeBlocks(parsed);
        if (blocks.length === 0) {
          responses.push({
            functionResponse: {
              name,
              response: { error: 'blocks_json is not a valid UI array; answer with Markdown instead' },
            },
          });
          continue;
        }
        renderedUi.add(raw);
        uiSeq += 1;
        emit({ type: 'ui', id: `ui-${uiSeq}`, source: 'model', blocks });
        responses.push({
          functionResponse: {
            name,
            response: { result: `rendered ${blocks.length} blocks${dropped ? `, dropped ${dropped} invalid` : ''}` },
          },
        });
        continue;
      }

      const tool = getTool(name);
      if (!tool) {
        responses.push({ functionResponse: { name, response: { error: 'unknown tool' } } });
        continue;
      }

      const key = callKey(name, args as Record<string, unknown>);
      const previous = completedCalls.get(key);
      if (previous !== undefined) {
        // The model asked for work it already has: replay the stored result instead of
        // querying D1 again, and nudge it to write the answer.
        repeatedCalls += 1;
        responses.push({
          functionResponse: {
            name,
            response: {
              result: previous,
              note: 'هذه العملية نُفِّذت بالفعل في هذه الجلسة بنفس النتيجة. لا تعِد استدعاء أي أداة، واكتب الإجابة النهائية الآن اعتماداً على النتائج أعلاه.',
            },
          },
        });
        if (repeatedCalls >= MAX_REPEATED_CALLS) {
          stopAfterRound = true;
          break;
        }
        continue;
      }

      operationSeq += 1;
      const stepId = `op-${operationSeq}`;

      const title =
        callIndex === 0 && preamble
          ? preamble.split('\n').find((line) => line.trim())?.slice(0, 140) ?? describeToolCall(tool, args, lang)
          : describeToolCall(tool, args, lang);

      emit({ type: 'step', id: stepId, title, status: 'running', icon: tool.icon });
      const startedAt = Date.now();
      try {
        const result = await tool.run({ db: params.db, user: params.user, lang }, args);
        executed += 1;
        executedTools.push(tool.name);
        emit({
          type: 'step',
          id: stepId,
          title,
          status: 'done',
          detail: result.summary,
          preview: result.preview,
          output: result.forModel.slice(0, 1600),
          duration_ms: Date.now() - startedAt,
        });
        if (result.ui && result.ui.length > 0) {
          const { blocks } = sanitizeBlocks(result.ui);
          if (blocks.length > 0) {
            uiSeq += 1;
            emit({ type: 'ui', id: `ui-${uiSeq}`, source: 'tool', blocks });
          }
        }
        completedCalls.set(key, result.forModel);
        responses.push({ functionResponse: { name, response: { result: result.forModel } } });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        emit({
          type: 'step',
          id: stepId,
          title,
          status: 'error',
          detail: message,
          duration_ms: Date.now() - startedAt,
        });
        responses.push({ functionResponse: { name, response: { error: message } } });
      }
    }

    contents.push({ role: 'user', parts: responses });
    if (stopAfterRound) break;
  }

  if (!finalText) {
    const closing = await callModel(
      params,
      system,
      [
        ...contents,
        {
          role: 'user',
          parts: [{ text: 'اكتب الآن الإجابة النهائية بصيغة Markdown اعتماداً على نتائج العمليات السابقة، دون استدعاء أي أداة.' }],
        },
      ],
      0.3,
      true,
      trace
    );
    finalText = closing
      .filter((p) => typeof p.text === 'string')
      .map((p) => p.text ?? '')
      .join('')
      .trim();
  }

  if (!finalText) {
    finalText =
      lang === 'en'
        ? 'I ran the operations but could not compose a final answer. Please try again with a more specific question.'
        : 'نفّذت العمليات المطلوبة لكن لم أتمكن من صياغة الإجابة النهائية. أعد صياغة السؤال بشكل أوضح.';
  }

  return {
    text: finalText,
    provider: trace.provider ?? (executed > 0 ? 'gemini+tools' : 'gemini'),
    suggestions: suggestionsFromTools(lang, executedTools),
  };
}

interface LocalOperation {
  tool: string;
  args: Record<string, unknown>;
  title?: string;
}

const STOP_WORDS =
  /(اعمل|اعملي|أريد|اريد|عايز|عاوز|ممكن|من فضلك|لو سمحت|اعطني|اعطيني|لي|لنا|تقرير|ملف|بيانات|حالة|احصائيات|إحصائيات|عن|الطالب|طالب|show|me|report|for|about|student)/g;

function guessStudentName(message: string): string {
  const cleaned = message
    .replace(STOP_WORDS, ' ')
    .replace(/[؟?!.,،:؛]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length >= 3 && cleaned.split(' ').length <= 4 ? cleaned : '';
}

function guessVerseRange(message: string): { from?: number; to?: number } {
  const match = /(\d+)\s*(?:-|–|الى|إلى|to|حتى)\s*(\d+)/.exec(message);
  if (match?.[1] && match[2]) return { from: Number(match[1]), to: Number(match[2]) };
  const single = /(?:ايه|آيه|اية|verse)\s*(\d+)/i.exec(message);
  if (single?.[1]) return { from: Number(single[1]), to: Number(single[1]) + 2 };
  return {};
}

function planLocalOperations(message: string, mode: string, hasAttachments: boolean): LocalOperation[] {
  const n = normalizeArabic(message);
  const ops: LocalOperation[] = [];
  const push = (tool: string, args: Record<string, unknown> = {}) => {
    if (!ops.some((op) => op.tool === tool)) ops.push({ tool, args });
  };
  const has = (...words: string[]) => words.some((word) => n.includes(normalizeArabic(word)));

  if (has('حضور', 'حضر', 'حاضر', 'غياب', 'غاب', 'غائب', 'attendance', 'absent', 'present')) {
    push('attendance_today', {});
  }
  if (
    has('مالي', 'ماليه', 'ايراد', 'ايرادات', 'مصروف', 'مصروفات', 'صافي', 'رسوم', 'راتب', 'رواتب', 'ميزانيه', 'ميزانية', 'finance', 'income', 'expense', 'budget')
  ) {
    push('finance_summary', {});
  }
  if (has('حلق', 'حلقه', 'فصل', 'معلمين', 'classes', 'circles')) push('classes_overview', {});

  const wantsReport = has('تقرير', 'ملف الطالب', 'progress', 'report', 'مستوي', 'مستوى');
  const studentName = wantsReport ? guessStudentName(message) : '';
  if (studentName) push('student_report', { student: studentName });
  else if (wantsReport && has('طلاب', 'students')) push('list_students', { limit: 10 });

  if (has('طلاب', 'students', 'قائمه')) push('list_students', { limit: 12 });

  const wantsPlan = has('خطه', 'خطة', 'plan', 'جدول', 'احفظ', 'حفظ', 'ورد', 'مراجعه', 'مراجعة');
  if (wantsPlan) push('memorization_plan', { surah_name: message });

  if (has('ايه', 'آيه', 'ايات', 'آيات', 'ayah', 'verse', 'موضع')) {
    push('ayah_lookup', { surah_name: message, ...guessVerseRange(message) });
  }

  if (has('سوره', 'سورة', 'surah')) push('surah_info', { surah_name: message });

  if (has('تفسير', 'معني', 'معنى', 'حديث', 'مصدر', 'tafsir', 'tajweed', 'تجويد')) {
    push('knowledge_search', { query: message });
  } else if (!hasAttachments && has('مكتبه', 'مكتبة', 'library')) {
    push('knowledge_search', { query: message });
  }

  if (
    has('احصائ', 'إحصائ', 'ملخص', 'لوحه', 'لوحة', 'كم عدد', 'عدد الطلاب', 'stats', 'overview', 'summary', 'dashboard') ||
    mode === 'analyst'
  ) {
    push('academy_overview', {});
  }

  if (ops.some((op) => op.tool === 'memorization_plan')) {
    const trimmed = ops.filter((op) => op.tool === 'memorization_plan' || op.tool === 'knowledge_search');
    ops.length = 0;
    ops.push(...trimmed);
  }

  if (ops.length === 0 && !hasAttachments && message.trim().length > 8) {
    push('knowledge_search', { query: message });
  }

  if (ops.length === 0 && !hasAttachments) {
    push('academy_overview', {});
  }

  return ops.slice(0, 4);
}

function localIntro(lang: AgentLang, count: number): string {
  if (lang === 'en') {
    return count > 0
      ? `I ran **${count} operation${count > 1 ? 's' : ''}** on the academy database. Here is what I found:`
      : 'Here is what I can do for you right now:';
  }
  return count > 0
    ? `نفّذت **${count} عملية** على بيانات الأكاديمية، وهذه الخلاصة:`
    : 'هذا ما أستطيع تنفيذه لك الآن:';
}

function localHelp(lang: AgentLang): string {
  if (lang === 'en') {
    return [
      '### What I can operate',
      '1. **Academy overview** — students, circles, today attendance, monthly balance.',
      '2. **Student report** — recitations, exams, attendance and fees for a specific student.',
      '3. **Attendance** — who attended today and who is absent.',
      '4. **Finances** — income, expenses and net for the month.',
      '5. **Mushaf tools** — Surah info, exact verses, memorization plans.',
      '6. **Knowledge library** — approved tafsir, tajweed and hadith entries.',
      '',
      'You can also attach an image or PDF and I will run OCR on it.',
    ].join('\n');
  }
  return [
    '### ما أستطيع تنفيذه',
    '1. **لوحة الأكاديمية** — الطلاب والحلقات وحضور اليوم ورصيد الشهر.',
    '2. **تقرير طالب** — التسميعات والاختبارات والحضور والرسوم لطالب محدد.',
    '3. **الحضور والغياب** — من حضر اليوم ومن تأخر.',
    '4. **المالية** — الإيرادات والمصروفات وصافي الشهر.',
    '5. **أدوات المصحف** — معلومات السورة، نص الآيات، خطة حفظ مؤرخة.',
    '6. **المكتبة العلمية** — التفسير والتجويد والأحاديث المعتمدة.',
    '',
    'ويمكنك إرفاق صورة أو PDF وسأشغّل عليها OCR وأقرأ محتواها.',
  ].join('\n');
}

function localFollowUps(lang: AgentLang, ops: LocalOperation[]): string {
  const suggestions: string[] = [];
  if (ops.some((op) => op.tool === 'attendance_today')) {
    suggestions.push(lang === 'en' ? 'Show absent students report' : 'اعمل تقرير بالغائبين');
  }
  if (ops.some((op) => op.tool === 'academy_overview')) {
    suggestions.push(lang === 'en' ? 'Review this month finances' : 'راجع مالية الشهر');
  }
  if (ops.some((op) => op.tool === 'student_report')) {
    suggestions.push(lang === 'en' ? 'Build a revision plan for this student' : 'اعمل خطة مراجعة لهذا الطالب');
  }
  if (suggestions.length === 0) {
    suggestions.push(lang === 'en' ? 'Build a 30-day memorization plan' : 'اعمل خطة حفظ 30 يوماً');
    suggestions.push(lang === 'en' ? "Show today's attendance" : 'من حضر اليوم؟');
  }
  return [`### ${lang === 'en' ? 'Next step' : 'الخطوة التالية'}`, ...suggestions.map((s) => `- ${s}`)].join('\n');
}

function localSuggestions(lang: AgentLang, ops: LocalOperation[]): string[] {
  const tools = new Set(ops.map((op) => op.tool));
  const out: string[] = [];
  const add = (ar: string, en: string) => out.push(lang === 'en' ? en : ar);

  if (tools.has('attendance_today')) add('اعمل تقرير بالغائبين وأرسله للمعلمين', 'Build an absentee report for teachers');
  if (tools.has('academy_overview')) add('راجع مالية الشهر وقارنها بالشهر الماضي', 'Review this month finances vs last month');
  if (tools.has('student_report')) add('اعمل خطة مراجعة لهذا الطالب', 'Build a revision plan for this student');
  if (tools.has('memorization_plan')) add('حوّل الخطة إلى جدول أسبوعي للمعلم', 'Turn the plan into a weekly teacher schedule');
  if (tools.has('surah_info') || tools.has('ayah_lookup')) add('فسّر الآيات من المكتبة العلمية', 'Explain the verses from the knowledge library');
  if (tools.has('finance_summary')) add('اكتب ملاحظة إدارية عن أكبر بند مصروف', 'Draft a note about the biggest expense line');
  if (tools.has('knowledge_search')) add('لخّص لي أهم ما في المكتبة عن هذا الموضوع', 'Summarise the library material on this topic');

  if (out.length === 0) {
    add('من حضر اليوم؟', "Who attended today?");
    add('راجع مالية الشهر', 'Review this month finances');
    add('اعمل خطة حفظ لسورة الملك', 'Build a plan for Surah Al-Mulk');
  }
  return out.slice(0, 3);
}

function suggestionsFromTools(lang: AgentLang, toolNames: string[]): string[] {
  const tools = new Set(toolNames);
  const ops: LocalOperation[] = [...tools].map((tool) => ({ tool, args: {} }));
  return localSuggestions(lang, ops);
}

async function composeWithWorkersAi(
  ai: Ai,
  message: string,
  blocks: string[],
  lang: AgentLang
): Promise<string | null> {
  const runner = ai as unknown as {
    run: (model: string, input: unknown) => Promise<{ response?: string } | null>;
  };
  const system = [
    'أنت وكيل أَلْوَاح الذكي. لديك نتائج عمليات حقيقية من قاعدة بيانات الأكاديمية.',
    'اكتب إجابة Markdown منظمة بالعربية الفصحى: عنوان قصير، نقاط، ثم "الخطوة التالية".',
    'لا تختلق أي رقم غير موجود في النتائج.',
  ].join('\n');
  try {
    const res = await runner.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: `سؤال المستخدم: ${message}\n\nنتائج العمليات:\n${blocks.join('\n\n')}` },
      ],
      max_tokens: 900,
      temperature: 0.35,
    });
    const text = res?.response?.trim();
    return text && text.length > 40 ? text : null;
  } catch {
    return null;
  }
}

function attachmentAnswer(text: string, lang: AgentLang): string {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  const words = text.split(/\s+/).filter(Boolean).length;
  const dates = Array.from(new Set(text.match(/\d{4}-\d{1,2}-\d{1,2}|\d{1,2}-\d{1,2}-\d{4}|\d{1,2}\/\d{1,2}\/\d{2,4}/g) ?? []));
  const numbers = Array.from(new Set(text.match(/\d+/g) ?? [])).slice(0, 8);

  if (lang === 'en') {
    return [
      '### What I read in the attachment',
      `- ${lines.length} lines · ${words} words · ${text.length} characters`,
      dates.length ? `- Dates found: ${dates.join(' · ')}` : '',
      numbers.length ? `- Numbers found: ${numbers.join(' · ')}` : '',
      '',
      'Ask me to turn this into records, attendance, or a plan and I will act on the extracted text.',
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    '### ما قرأته في المرفق',
    `- ${lines.length} سطراً · ${words} كلمة · ${text.length} حرفاً`,
    dates.length ? `- التواريخ الموجودة: ${dates.join(' · ')}` : '',
    numbers.length ? `- الأرقام الموجودة: ${numbers.join(' · ')}` : '',
    '',
    'اطلب مني تحويله إلى سجلات أو حضور أو خطة حفظ وسأنفّذها على النص المستخرج.',
  ]
    .filter(Boolean)
    .join('\n');
}

async function runLocalAgent(params: RunAgentParams, prepared: PreparedAttachments): Promise<AgentRunResult> {
  const { emit, lang } = params;
  const visionBlocked = params.attachments.length > 0 && prepared.files.length === 0;
  const operations = visionBlocked
    ? []
    : planLocalOperations(params.message, params.mode, prepared.files.length > 0);

  emit({
    type: 'plan',
    steps: operations.map((op, i) => ({
      id: `plan-${i}`,
      title: getTool(op.tool)?.[lang === 'en' ? 'titleEn' : 'titleAr'] ?? op.tool,
    })),
  });

  const blocks: string[] = [];
  const allBlocks: string[] = [];
  let executed = 0;

  for (const [index, op] of operations.entries()) {
    const tool = getTool(op.tool);
    if (!tool) continue;
    const stepId = `op-${index + 1}`;
    const title = op.title ?? describeToolCall(tool, op.args, lang);
    emit({ type: 'step', id: stepId, title, status: 'running', icon: tool.icon });
    const startedAt = Date.now();
    try {
      const result = await tool.run({ db: params.db, user: params.user, lang }, op.args);
      executed += 1;
      allBlocks.push(result.forModel);
      // When a tool ships UI blocks the visual carries the data, so the raw
      // markdown dump is skipped to avoid printing every number twice.
      if (!result.ui || result.ui.length === 0) blocks.push(result.forModel);
      emit({
        type: 'step',
        id: stepId,
        title,
        status: 'done',
        detail: result.summary,
        preview: result.preview,
        output: result.forModel.slice(0, 1600),
        duration_ms: Date.now() - startedAt,
      });
      if (result.ui && result.ui.length > 0) {
        const { blocks } = sanitizeBlocks(result.ui);
        if (blocks.length > 0) emit({ type: 'ui', id: `ui-${index + 1}`, source: 'tool', blocks });
      }
    } catch (err) {
      emit({
        type: 'step',
        id: stepId,
        title,
        status: 'error',
        detail: err instanceof Error ? err.message : String(err),
        duration_ms: Date.now() - startedAt,
      });
    }
  }

  let body: string;
  if (executed === 0) {
    body = visionBlocked
      ? [
          lang === 'en' ? '### Attachments' : '### المرفقات',
          lang === 'en'
            ? 'I received the files, but the vision/OCR engine is not configured on the server yet, so I cannot extract their text. Add GEMINI_API_KEY to enable it, or paste the text here and I will analyse it immediately.'
            : 'وصلتني المرفقات، لكن محرك قراءة الصور والملفات (OCR) غير مهيأ على الخادم بعد، فلا أستطيع استخراج نصها. أضف GEMINI_API_KEY لتفعيله، أو الصق النص هنا وسأحلله فوراً.',
        ].join('\n\n')
      : prepared.ocrText.trim()
        ? attachmentAnswer(prepared.ocrText, lang)
        : localHelp(lang);
  } else if (params.workersAi) {
    const composed = await composeWithWorkersAi(params.workersAi, params.message, allBlocks, lang);
    body = composed ?? [localIntro(lang, executed), ...blocks, localFollowUps(lang, operations)].join('\n\n');
  } else {
    body = [localIntro(lang, executed), ...blocks, localFollowUps(lang, operations)].join('\n\n');
  }

  if (prepared.ocrText) {
    const excerpt = prepared.ocrText.slice(0, 1200);
    body += [
      '',
      lang === 'en' ? '### Extracted attachment text' : '### النص المستخرج من المرفقات',
      '```',
      excerpt,
      '```',
    ].join('\n');
  }

  if (!params.geminiApiKey) {
    body += params.workersAi
      ? `\n\n> ${lang === 'en' ? 'Composed with Cloudflare Workers AI over real database operations.' : 'تمت الصياغة بنموذج Workers AI على نتائج عمليات حقيقية.'}`
      : `\n\n> ${lang === 'en' ? 'Executed by the local data agent — add GEMINI_API_KEY for full natural-language reasoning.' : 'نُفِّذ بواسطة وكيل البيانات المحلي — أضف GEMINI_API_KEY لتفعيل الاستدلال اللغوي الكامل.'}`;
  }

  return {
    text: body,
    provider: params.workersAi && executed > 0 ? 'workers_ai+tools' : 'local+tools',
    suggestions: localSuggestions(lang, operations),
  };
}

async function logInteraction(params: RunAgentParams, reply: string, provider: string): Promise<void> {
  await params.db
    .prepare(
      `INSERT INTO ai_interaction_logs (user_id, student_id, mode, user_message, bot_reply, cited_sources)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .bind(
      params.user.id,
      params.user.studentId ?? null,
      params.mode,
      params.message.slice(0, 2000),
      reply.slice(0, 8000),
      provider
    )
    .run()
    .catch(() => {});
}

export async function runAgent(params: RunAgentParams): Promise<void> {
  const runId = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `run-${Date.now()}`;
  const provider = params.geminiApiKey ? 'gemini' : params.workersAi ? 'workers_ai' : 'local';
  params.emit({ type: 'start', run_id: runId, provider });

  try {
    const prepared = await prepareAttachments(params);
    const userMessage = buildUserMessage(params.message, prepared);

    let result: AgentRunResult;
    if (params.geminiApiKey || params.aiEnv) {
      try {
        result = await runGeminiAgent(params, userMessage);
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        params.emit({
          type: 'step',
          id: 'fallback',
          title: params.lang === 'en' ? 'Falling back to local data agent' : 'التحويل إلى وكيل البيانات المحلي',
          status: 'error',
          detail: reason.slice(0, 200),
        });
        result = await runLocalAgent(params, prepared);
      }
    } else {
      result = await runLocalAgent(params, prepared);
    }

    await streamText(result.text, params.emit);
    if (result.suggestions && result.suggestions.length > 0) {
      params.emit({ type: 'suggestions', items: result.suggestions });
    }
    params.emit({ type: 'done', text: result.text, provider: result.provider });
    await logInteraction(params, result.text, result.provider);
  } catch (err) {
    params.emit({
      type: 'error',
      message: err instanceof Error ? err.message : 'تعذّر تنفيذ العملية',
    });
  }
}
