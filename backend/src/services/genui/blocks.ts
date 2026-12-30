/**
 * Generative UI protocol.
 *
 * The agent never ships HTML, CSS or JavaScript to the browser. It ships a
 * declarative tree of typed nodes; the frontend maps each `type` to a trusted
 * React component from a fixed registry. Anything that does not validate is
 * dropped, so a bad or hostile payload degrades to plain text instead of
 * executing.
 */

export type GenUiTone = 'emerald' | 'amber' | 'rose' | 'slate' | 'sky';

export interface GenUiBase {
  type: string;
}

export interface HeadingNode extends GenUiBase {
  type: 'heading';
  text: string;
  level?: 2 | 3 | 4;
}

export interface TextNode extends GenUiBase {
  type: 'text';
  text: string;
  muted?: boolean;
}

export interface KpiNode extends GenUiBase {
  type: 'kpi';
  items: Array<{ label: string; value: string; hint?: string; tone?: GenUiTone }>;
}

export interface BarNode extends GenUiBase {
  type: 'bar';
  title?: string;
  unit?: string;
  data: Array<{ label: string; value: number; tone?: GenUiTone }>;
}

export interface DonutNode extends GenUiBase {
  type: 'donut';
  title?: string;
  center?: string;
  data: Array<{ label: string; value: number; tone?: GenUiTone }>;
}

export interface LineNode extends GenUiBase {
  type: 'line';
  title?: string;
  unit?: string;
  series: Array<{ name: string; points: Array<{ x: string; y: number }> }>;
}

export type TableCell = string | number | null;

export interface TableColumn {
  key: string;
  label: string;
  align?: 'start' | 'end';
  type?: 'text' | 'number' | 'badge';
}

export interface TableNode extends GenUiBase {
  type: 'table';
  title?: string;
  columns: TableColumn[];
  rows: Array<Record<string, TableCell>>;
  searchable?: boolean;
  sortable?: boolean;
  exportable?: boolean;
  pageSize?: number;
}

export interface TimelineNode extends GenUiBase {
  type: 'timeline';
  items: Array<{ title: string; date?: string; detail?: string; status?: 'done' | 'current' | 'todo' }>;
}

export interface ChecklistNode extends GenUiBase {
  type: 'checklist';
  id: string;
  title?: string;
  items: Array<{ id: string; label: string; done?: boolean }>;
}

export interface ProgressNode extends GenUiBase {
  type: 'progress';
  items: Array<{ label: string; value: number; max?: number; hint?: string }>;
}

export interface CalloutNode extends GenUiBase {
  type: 'callout';
  tone?: GenUiTone;
  title?: string;
  text: string;
}

export interface CardsNode extends GenUiBase {
  type: 'cards';
  columns?: 2 | 3 | 4;
  items: Array<{
    title: string;
    text?: string;
    icon?: string;
    badge?: string;
    actions?: Array<{ label: string; prompt: string }>;
  }>;
}

export interface TabsNode extends GenUiBase {
  type: 'tabs';
  tabs: Array<{ label: string; blocks: GenUiNode[] }>;
}

export interface KvNode extends GenUiBase {
  type: 'kv';
  items: Array<{ label: string; value: string }>;
}

export interface CodeNode extends GenUiBase {
  type: 'code';
  lang?: string;
  code: string;
}

export interface ActionsNode extends GenUiBase {
  type: 'actions';
  items: Array<{ label: string; prompt: string; tone?: GenUiTone }>;
}

export interface FormField {
  id: string;
  label: string;
  type: 'text' | 'number' | 'textarea' | 'select' | 'date' | 'checkbox';
  placeholder?: string;
  required?: boolean;
  options?: Array<{ value: string; label: string }>;
}

export interface FormNode extends GenUiBase {
  type: 'form';
  id: string;
  title?: string;
  description?: string;
  fields: FormField[];
  submitLabel: string;
}

export interface CarouselNode extends GenUiBase {
  type: 'carousel';
  label?: string;
  items: Array<{ title: string; text?: string; badge?: string; tone?: GenUiTone }>;
}

export interface GalleryNode extends GenUiBase {
  type: 'gallery';
  columns?: 2 | 3 | 4;
  images: Array<{ src: string; alt: string; caption?: string }>;
}

export interface FlowNode extends GenUiBase {
  type: 'flow';
  title?: string;
  direction?: 'vertical' | 'horizontal';
  steps: Array<{ title: string; text?: string; tone?: GenUiTone }>;
}

export interface QuizNode extends GenUiBase {
  type: 'quiz';
  id: string;
  question: string;
  options: Array<{ id: string; label: string; correct?: boolean }>;
  explanation?: string;
}

export interface FlashcardsNode extends GenUiBase {
  type: 'flashcards';
  id: string;
  title?: string;
  cards: Array<{ front: string; back: string }>;
}

export interface MathNode extends GenUiBase {
  type: 'math';
  expression: string;
  display?: boolean;
}

export interface FileNode extends GenUiBase {
  type: 'file';
  name: string;
  kind: 'pdf' | 'doc' | 'image' | 'audio' | 'video' | 'sheet' | 'other';
  size?: string;
  href?: string;
}

export type GenUiNode =
  | HeadingNode
  | TextNode
  | KpiNode
  | BarNode
  | DonutNode
  | LineNode
  | TableNode
  | TimelineNode
  | ChecklistNode
  | ProgressNode
  | CalloutNode
  | CardsNode
  | TabsNode
  | KvNode
  | CodeNode
  | ActionsNode
  | FormNode
  | CarouselNode
  | GalleryNode
  | FlowNode
  | QuizNode
  | FlashcardsNode
  | MathNode
  | FileNode;

export const GENUI_LIMITS = {
  maxNodes: 40,
  maxDepth: 3,
  maxRows: 200,
  maxColumns: 12,
  maxString: 4000,
  maxPayloadBytes: 96_000,
} as const;

const TONES: GenUiTone[] = ['emerald', 'amber', 'rose', 'slate', 'sky'];

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function str(value: unknown, max: number = GENUI_LIMITS.maxString): string {
  if (typeof value === 'string') return value.slice(0, max);
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function optionalStr(value: unknown, max: number = 400): string | undefined {
  const text = str(value, max).trim();
  return text ? text : undefined;
}

function num(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function tone(value: unknown): GenUiTone | undefined {
  return typeof value === 'string' && (TONES as string[]).includes(value) ? (value as GenUiTone) : undefined;
}

function list(value: unknown, max: number): unknown[] {
  return Array.isArray(value) ? value.slice(0, max) : [];
}

/** Only http(s), root-relative and raster data URLs may reach an `img`/`a`. */
function safeUrl(value: unknown): string | null {
  const raw = str(value, 2000).trim();
  if (!raw) return null;
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(raw)) return raw;
  return null;
}

function points(value: unknown): Array<{ x: string; y: number }> {
  return list(value, GENUI_LIMITS.maxRows)
    .map((point) => {
      const record = asRecord(point);
      const y = num(record?.y);
      const x = str(record?.x, 60).trim();
      return y === null || !x ? null : { x, y };
    })
    .filter((point): point is NonNullable<typeof point> => point !== null);
}

function childBlocks(value: unknown, depth: number): GenUiNode[] {
  return list(value, GENUI_LIMITS.maxNodes)
    .map((node) => sanitizeNode(node, depth + 1))
    .filter((node): node is NonNullable<typeof node> => node !== null);
}

function formFields(value: unknown): FormField[] {
  const types: FormField['type'][] = ['text', 'number', 'textarea', 'select', 'date', 'checkbox'];
  return list(value, 20)
    .map((raw): FormField | null => {
      const record = asRecord(raw);
      const id = str(record?.id, 40).trim();
      const label = str(record?.label, 200).trim();
      const type = types.includes(record?.type as FormField['type']) ? (record?.type as FormField['type']) : 'text';
      if (!id || !label) return null;
      const options = list(record?.options, 20)
        .map((option) => {
          const optionRecord = asRecord(option);
          const optionValue = str(optionRecord?.value, 80).trim();
          const optionLabel = str(optionRecord?.label, 120).trim() || optionValue;
          return optionValue ? { value: optionValue, label: optionLabel } : null;
        })
        .filter((option): option is NonNullable<typeof option> => option !== null);
      return {
        id,
        label,
        type,
        placeholder: optionalStr(record?.placeholder, 160),
        required: record?.required === true,
        options: options.length ? options : undefined,
      };
    })
    .filter((field): field is NonNullable<typeof field> => field !== null);
}

/** Validates one node; returns null when the node cannot be rendered safely. */
function sanitizeNode(raw: unknown, depth: number): GenUiNode | null {
  if (depth > GENUI_LIMITS.maxDepth) return null;
  const record = asRecord(raw);
  if (!record) return null;
  const type = str(record.type, 40).trim();

  switch (type) {
    case 'heading': {
      const text = str(record.text, 300).trim();
      if (!text) return null;
      const level = record.level === 2 || record.level === 3 || record.level === 4 ? record.level : 3;
      return { type, text, level };
    }
    case 'text': {
      const text = str(record.text).trim();
      if (!text) return null;
      return { type, text, muted: record.muted === true };
    }
    case 'kpi': {
      const items = list(record.items, 8)
        .map((item) => {
          const entry = asRecord(item);
          const label = str(entry?.label, 120).trim();
          const value = str(entry?.value, 60).trim();
          if (!label || !value) return null;
          return { label, value, hint: optionalStr(entry?.hint, 160), tone: tone(entry?.tone) };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);
      return items.length ? { type, items } : null;
    }
    case 'bar':
    case 'donut': {
      const data = list(record.data, 16)
        .map((item) => {
          const entry = asRecord(item);
          const label = str(entry?.label, 80).trim();
          const value = num(entry?.value);
          if (!label || value === null) return null;
          return { label, value: Math.round(value * 100) / 100, tone: tone(entry?.tone) };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);
      if (!data.length) return null;
      if (type === 'bar') {
        return { type: 'bar', data, title: optionalStr(record.title, 160), unit: optionalStr(record.unit, 20) };
      }
      return { type: 'donut', data, title: optionalStr(record.title, 160), center: optionalStr(record.center, 40) };
    }
    case 'line': {
      const series = list(record.series, 4)
        .map((item) => {
          const entry = asRecord(item);
          const name = str(entry?.name, 80).trim();
          const seriesPoints = points(entry?.points);
          if (!name || !seriesPoints.length) return null;
          return { name, points: seriesPoints };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);
      if (!series.length) return null;
      return { type, series, title: optionalStr(record.title, 160), unit: optionalStr(record.unit, 20) };
    }
    case 'table': {
      const columns = list(record.columns, GENUI_LIMITS.maxColumns)
        .map((column) => {
          const entry = asRecord(column);
          const key = str(entry?.key, 60).trim();
          const label = str(entry?.label, 120).trim();
          if (!key || !label) return null;
          const align: 'start' | 'end' | undefined =
            entry?.align === 'end' || entry?.align === 'start' ? entry.align : undefined;
          const cellType: 'text' | 'number' | 'badge' | undefined =
            entry?.type === 'number' || entry?.type === 'badge' || entry?.type === 'text' ? entry.type : undefined;
          return { key, label, align, type: cellType };
        })
        .filter((column): column is NonNullable<typeof column> => column !== null);
      if (!columns.length) return null;
      const keys = new Set(columns.map((column) => column.key));
      const rows = list(record.rows, GENUI_LIMITS.maxRows).map((row) => {
        const source = asRecord(row) ?? {};
        const clean: Record<string, TableCell> = {};
        for (const [key, value] of Object.entries(source)) {
          if (!keys.has(key)) continue;
          if (typeof value === 'number' && Number.isFinite(value)) clean[key] = value;
          else if (value === null) clean[key] = null;
          else clean[key] = str(value, 400);
        }
        return clean;
      });
      return {
        type,
        columns,
        rows,
        title: optionalStr(record.title, 160),
        searchable: record.searchable === true,
        sortable: record.sortable === true,
        exportable: record.exportable === true,
        pageSize: Math.min(Math.max(num(record.pageSize) ?? 10, 3), 50),
      };
    }
    case 'timeline': {
      const items = list(record.items, 30)
        .map((item) => {
          const entry = asRecord(item);
          const title = str(entry?.title, 200).trim();
          if (!title) return null;
          const status =
            entry?.status === 'done' || entry?.status === 'current' || entry?.status === 'todo'
              ? (entry.status as 'done' | 'current' | 'todo')
              : undefined;
          return { title, date: optionalStr(entry?.date, 40), detail: optionalStr(entry?.detail, 400), status };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);
      return items.length ? { type, items } : null;
    }
    case 'checklist': {
      const id = str(record.id, 60).trim();
      const items = list(record.items, 40)
        .map((item) => {
          const entry = asRecord(item);
          const itemId = str(entry?.id, 60).trim();
          const label = str(entry?.label, 240).trim();
          if (!itemId || !label) return null;
          return { id: itemId, label, done: entry?.done === true };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);
      if (!id || !items.length) return null;
      return { type, id, items, title: optionalStr(record.title, 160) };
    }
    case 'progress': {
      const items = list(record.items, 12)
        .map((item) => {
          const entry = asRecord(item);
          const label = str(entry?.label, 120).trim();
          const value = num(entry?.value);
          if (!label || value === null) return null;
          const max = num(entry?.max);
          return { label, value, max: max && max > 0 ? max : undefined, hint: optionalStr(entry?.hint, 120) };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);
      return items.length ? { type, items } : null;
    }
    case 'callout': {
      const text = str(record.text).trim();
      if (!text) return null;
      return { type, text, tone: tone(record.tone) ?? 'emerald', title: optionalStr(record.title, 160) };
    }
    case 'cards': {
      const items = list(record.items, 12)
        .map((item) => {
          const entry = asRecord(item);
          const title = str(entry?.title, 160).trim();
          if (!title) return null;
          const actions = list(entry?.actions, 3)
            .map((action) => {
              const actionRecord = asRecord(action);
              const label = str(actionRecord?.label, 80).trim();
              const prompt = str(actionRecord?.prompt, 500).trim();
              return label && prompt ? { label, prompt } : null;
            })
            .filter((action): action is NonNullable<typeof action> => action !== null);
          return {
            title,
            text: optionalStr(entry?.text, 600),
            icon: optionalStr(entry?.icon, 40),
            badge: optionalStr(entry?.badge, 40),
            actions: actions.length ? actions : undefined,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);
      if (!items.length) return null;
      const columns = record.columns === 2 || record.columns === 3 || record.columns === 4 ? record.columns : 3;
      return { type, items, columns };
    }
    case 'tabs': {
      const tabs = list(record.tabs, 6)
        .map((tab) => {
          const entry = asRecord(tab);
          const label = str(entry?.label, 60).trim();
          const tabBlocks = childBlocks(entry?.blocks, depth);
          return label && tabBlocks.length ? { label, blocks: tabBlocks } : null;
        })
        .filter((tab): tab is NonNullable<typeof tab> => tab !== null);
      return tabs.length ? { type, tabs } : null;
    }
    case 'kv': {
      const items = list(record.items, 20)
        .map((item) => {
          const entry = asRecord(item);
          const label = str(entry?.label, 120).trim();
          const value = str(entry?.value, 300).trim();
          return label && value ? { label, value } : null;
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);
      return items.length ? { type, items } : null;
    }
    case 'code': {
      const code = str(record.code, GENUI_LIMITS.maxString);
      if (!code.trim()) return null;
      return { type, code, lang: optionalStr(record.lang, 20) };
    }
    case 'actions': {
      const items = list(record.items, 6)
        .map((item) => {
          const entry = asRecord(item);
          const label = str(entry?.label, 80).trim();
          const prompt = str(entry?.prompt, 500).trim();
          if (!label || !prompt) return null;
          const itemTone = tone(entry?.tone);
          return itemTone ? { label, prompt, tone: itemTone } : { label, prompt };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);
      return items.length ? { type, items } : null;
    }
    case 'carousel': {
      const items = list(record.items, 12)
        .map((item) => {
          const entry = asRecord(item);
          const title = str(entry?.title, 160).trim();
          if (!title) return null;
          return {
            title,
            text: optionalStr(entry?.text, 600),
            badge: optionalStr(entry?.badge, 40),
            tone: tone(entry?.tone),
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);
      return items.length ? { type, items, label: optionalStr(record.label, 80) } : null;
    }
    case 'gallery': {
      const images = list(record.images, 12)
        .map((image) => {
          const entry = asRecord(image);
          const src = safeUrl(entry?.src);
          if (!src) return null;
          return { src, alt: str(entry?.alt, 160).trim(), caption: optionalStr(entry?.caption, 200) };
        })
        .filter((image): image is NonNullable<typeof image> => image !== null);
      if (!images.length) return null;
      const columns = record.columns === 2 || record.columns === 3 || record.columns === 4 ? record.columns : 3;
      return { type, images, columns };
    }
    case 'flow': {
      const steps = list(record.steps, 8)
        .map((step) => {
          const entry = asRecord(step);
          const title = str(entry?.title, 160).trim();
          if (!title) return null;
          return { title, text: optionalStr(entry?.text, 400), tone: tone(entry?.tone) };
        })
        .filter((step): step is NonNullable<typeof step> => step !== null);
      if (!steps.length) return null;
      return {
        type,
        steps,
        title: optionalStr(record.title, 160),
        direction: record.direction === 'horizontal' ? 'horizontal' : 'vertical',
      };
    }
    case 'quiz': {
      const id = str(record.id, 60).trim();
      const question = str(record.question, 400).trim();
      const options = list(record.options, 6)
        .map((option) => {
          const entry = asRecord(option);
          const optionId = str(entry?.id, 40).trim();
          const label = str(entry?.label, 300).trim();
          if (!optionId || !label) return null;
          return { id: optionId, label, correct: entry?.correct === true };
        })
        .filter((option): option is NonNullable<typeof option> => option !== null);
      if (!id || !question || options.length < 2) return null;
      if (!options.some((option) => option.correct)) return null;
      return { type, id, question, options, explanation: optionalStr(record.explanation, 600) };
    }
    case 'flashcards': {
      const id = str(record.id, 60).trim();
      const cards = list(record.cards, 20)
        .map((card) => {
          const entry = asRecord(card);
          const front = str(entry?.front, 300).trim();
          const back = str(entry?.back, 600).trim();
          return front && back ? { front, back } : null;
        })
        .filter((card): card is NonNullable<typeof card> => card !== null);
      if (!id || !cards.length) return null;
      return { type, id, cards, title: optionalStr(record.title, 160) };
    }
    case 'math': {
      const expression = str(record.expression, 500).trim();
      if (!expression) return null;
      return { type, expression, display: record.display === true };
    }
    case 'file': {
      const name = str(record.name, 200).trim();
      const kinds: FileNode['kind'][] = ['pdf', 'doc', 'image', 'audio', 'video', 'sheet', 'other'];
      const kind = kinds.includes(record.kind as FileNode['kind']) ? (record.kind as FileNode['kind']) : 'other';
      if (!name) return null;
      return { type, name, kind, size: optionalStr(record.size, 40), href: safeUrl(record.href) ?? undefined };
    }
    case 'form': {
      const id = str(record.id, 60).trim();
      const fields = formFields(record.fields);
      if (!id || !fields.length) return null;
      return {
        type,
        id,
        fields,
        submitLabel: optionalStr(record.submitLabel, 60) ?? 'إرسال',
        title: optionalStr(record.title, 160),
        description: optionalStr(record.description, 400),
      };
    }
    default:
      return null;
  }
}

export interface GenUiValidation {
  blocks: GenUiNode[];
  dropped: number;
}

/** Drops every node that is unknown, oversized or malformed. Never throws. */
export function sanitizeBlocks(input: unknown): GenUiValidation {
  const source = Array.isArray(input) ? input : [input];
  const blocks: GenUiNode[] = [];
  let dropped = 0;

  for (const raw of source.slice(0, GENUI_LIMITS.maxNodes)) {
    const node = sanitizeNode(raw, 1);
    if (node) blocks.push(node);
    else dropped += 1;
  }

  if (JSON.stringify(blocks).length > GENUI_LIMITS.maxPayloadBytes) {
    return { blocks: [], dropped: dropped + blocks.length };
  }
  return { blocks, dropped };
}

export function countNodes(blocks: GenUiNode[]): number {
  let total = 0;
  for (const block of blocks) {
    total += 1;
    if (block.type === 'tabs') {
      for (const tab of block.tabs) total += countNodes(tab.blocks);
    }
  }
  return total;
}

/* ------------------------------------------------------------------ */
/* Builders — tools use these so UI data always comes from real rows.  */
/* ------------------------------------------------------------------ */

export const ui = {
  heading: (text: string, level: 2 | 3 | 4 = 3): HeadingNode => ({ type: 'heading', text, level }),
  text: (text: string, muted = false): TextNode => ({ type: 'text', text, muted }),
  kpi: (items: KpiNode['items']): KpiNode => ({ type: 'kpi', items }),
  bar: (data: BarNode['data'], options: { title?: string; unit?: string } = {}): BarNode => ({
    type: 'bar',
    data,
    ...options,
  }),
  donut: (data: DonutNode['data'], options: { title?: string; center?: string } = {}): DonutNode => ({
    type: 'donut',
    data,
    ...options,
  }),
  line: (series: LineNode['series'], options: { title?: string; unit?: string } = {}): LineNode => ({
    type: 'line',
    series,
    ...options,
  }),
  table: (columns: TableColumn[], rows: TableNode['rows'], options: Partial<TableNode> = {}): TableNode => ({
    type: 'table',
    columns,
    rows,
    ...options,
  }),
  timeline: (items: TimelineNode['items']): TimelineNode => ({ type: 'timeline', items }),
  checklist: (id: string, items: ChecklistNode['items'], title?: string): ChecklistNode => ({
    type: 'checklist',
    id,
    items,
    title,
  }),
  progress: (items: ProgressNode['items']): ProgressNode => ({ type: 'progress', items }),
  callout: (text: string, options: { tone?: GenUiTone; title?: string } = {}): CalloutNode => ({
    type: 'callout',
    text,
    tone: options.tone ?? 'emerald',
    title: options.title,
  }),
  cards: (items: CardsNode['items'], columns: 2 | 3 | 4 = 3): CardsNode => ({ type: 'cards', items, columns }),
  tabs: (tabs: TabsNode['tabs']): TabsNode => ({ type: 'tabs', tabs }),
  kv: (items: KvNode['items']): KvNode => ({ type: 'kv', items }),
  code: (code: string, lang?: string): CodeNode => ({ type: 'code', code, lang }),
  actions: (items: ActionsNode['items']): ActionsNode => ({ type: 'actions', items }),
  form: (form: Omit<FormNode, 'type'>): FormNode => ({ type: 'form', ...form }),
  carousel: (items: CarouselNode['items'], label?: string): CarouselNode => ({ type: 'carousel', items, label }),
  gallery: (images: GalleryNode['images'], columns: 2 | 3 | 4 = 3): GalleryNode => ({
    type: 'gallery',
    images,
    columns,
  }),
  flow: (steps: FlowNode['steps'], options: { title?: string; direction?: 'vertical' | 'horizontal' } = {}): FlowNode => ({
    type: 'flow',
    steps,
    ...options,
  }),
  quiz: (quiz: Omit<QuizNode, 'type'>): QuizNode => ({ type: 'quiz', ...quiz }),
  flashcards: (id: string, cards: FlashcardsNode['cards'], title?: string): FlashcardsNode => ({
    type: 'flashcards',
    id,
    cards,
    title,
  }),
  math: (expression: string, display = false): MathNode => ({ type: 'math', expression, display }),
  file: (file: Omit<FileNode, 'type'>): FileNode => ({ type: 'file', ...file }),
};
