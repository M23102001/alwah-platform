export type TaskType = 'quick_qa' | 'analysis' | 'coding' | 'vision' | 'research' | 'planning' | 'summarize' | 'translation';

export interface TaskProfile {
  taskType: TaskType;
  complexity: number;
  needsVision: boolean;
  needsTools: boolean;
  needsLongContext: boolean;
  needsReasoning: boolean;
  preferFast: boolean;
  preferredCapabilities: string[];
  reason: string;
}

const PATTERNS: Array<{ taskType: TaskType; pattern: RegExp; weight: number }> = [
  { taskType: 'coding', pattern: /(كود|برمج|دالة|خطأ برمجي|code|bug|function|typescript|javascript|sql|api)/i, weight: 0.9 },
  { taskType: 'research', pattern: /(ابحث|بحث|مصادر|مراجع|research|sources|latest|أحدث)/i, weight: 0.8 },
  { taskType: 'planning', pattern: /(خطة|خطّة|جدول|توزيع|plan|schedule|roadmap|استراتيجية)/i, weight: 0.75 },
  { taskType: 'analysis', pattern: /(تحليل|حلّل|قارن|مقارنة|تقرير|analyse|analyze|compare|report|insight)/i, weight: 0.7 },
  { taskType: 'summarize', pattern: /(لخّص|تلخيص|ملخص|summarize|summary|abstract)/i, weight: 0.6 },
  { taskType: 'translation', pattern: /(ترجم|ترجمة|translate|translation)/i, weight: 0.6 },
];

const REASONING_PATTERN = /(لماذا|اشرح|فسّر|استنتج|قارن|خطة|تحليل|why|explain|derive|prove|step by step|compare)/i;
const LONG_CONTEXT_PATTERN = /(كل السجلات|كامل|جميع|كل الطلاب|full|entire|all records)/i;

/**
 * Deterministic task profiling: no model call, no hidden state. The output drives candidate
 * scoring only — it never decides the answer itself.
 */
export function analyzeTask(input: {
  message: string;
  hasImages?: boolean;
  hasFiles?: boolean;
  historyLength?: number;
  forcedTask?: TaskType;
}): TaskProfile {
  const text = input.message.trim();
  const words = text.split(/\s+/).filter(Boolean).length;

  let taskType: TaskType = 'quick_qa';
  let bestWeight = 0;
  for (const rule of PATTERNS) {
    if (rule.pattern.test(text) && rule.weight > bestWeight) {
      taskType = rule.taskType;
      bestWeight = rule.weight;
    }
  }
  if (input.forcedTask) taskType = input.forcedTask;
  if (input.hasImages) taskType = 'vision';

  const needsReasoning = REASONING_PATTERN.test(text) || taskType === 'analysis' || taskType === 'planning';
  const needsLongContext = LONG_CONTEXT_PATTERN.test(text) || (input.historyLength ?? 0) > 12 || words > 220;

  const complexity = Math.max(
    0.1,
    Math.min(
      1,
      0.15 +
        Math.min(words / 200, 0.45) +
        (needsReasoning ? 0.2 : 0) +
        (needsLongContext ? 0.15 : 0) +
        (taskType === 'coding' || taskType === 'analysis' ? 0.15 : 0) +
        (input.hasImages ? 0.1 : 0)
    )
  );

  const preferredCapabilities: string[] = [];
  if (input.hasImages) preferredCapabilities.push('vision');
  if (taskType === 'coding') preferredCapabilities.push('coding');
  if (needsReasoning) preferredCapabilities.push('reasoning');
  if (input.hasFiles) preferredCapabilities.push('tools');

  return {
    taskType,
    complexity: Math.round(complexity * 100) / 100,
    needsVision: Boolean(input.hasImages),
    needsTools: Boolean(input.hasFiles) || taskType === 'analysis' || taskType === 'coding',
    needsLongContext,
    needsReasoning,
    preferFast: taskType === 'quick_qa' && complexity < 0.35,
    preferredCapabilities,
    reason: `task=${taskType} complexity=${complexity.toFixed(2)}${needsReasoning ? ' reasoning' : ''}${input.hasImages ? ' vision' : ''}`,
  };
}
