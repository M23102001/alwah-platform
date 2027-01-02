/**
 * Generative UI contract (client mirror of `backend/src/services/genui/blocks.ts`).
 *
 * The server validates every node before it is streamed; the client only maps
 * known `type` values to components from a fixed registry, so an unknown or
 * malformed node renders as nothing instead of executing anything.
 */

export type GenUiTone = 'emerald' | 'amber' | 'rose' | 'slate' | 'sky';

export interface HeadingNode {
  type: 'heading';
  text: string;
  level?: 2 | 3 | 4;
}
export interface TextNode {
  type: 'text';
  text: string;
  muted?: boolean;
}
export interface KpiNode {
  type: 'kpi';
  items: Array<{ label: string; value: string; hint?: string; tone?: GenUiTone }>;
}
export interface BarNode {
  type: 'bar';
  title?: string;
  unit?: string;
  data: Array<{ label: string; value: number; tone?: GenUiTone }>;
}
export interface DonutNode {
  type: 'donut';
  title?: string;
  center?: string;
  data: Array<{ label: string; value: number; tone?: GenUiTone }>;
}
export interface LineNode {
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
export interface TableNode {
  type: 'table';
  title?: string;
  columns: TableColumn[];
  rows: Array<Record<string, TableCell>>;
  searchable?: boolean;
  sortable?: boolean;
  exportable?: boolean;
  pageSize?: number;
}
export interface TimelineNode {
  type: 'timeline';
  items: Array<{ title: string; date?: string; detail?: string; status?: 'done' | 'current' | 'todo' }>;
}
export interface ChecklistNode {
  type: 'checklist';
  id: string;
  title?: string;
  items: Array<{ id: string; label: string; done?: boolean }>;
}
export interface ProgressNode {
  type: 'progress';
  items: Array<{ label: string; value: number; max?: number; hint?: string }>;
}
export interface CalloutNode {
  type: 'callout';
  tone?: GenUiTone;
  title?: string;
  text: string;
}
export interface CardsNode {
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
export interface TabsNode {
  type: 'tabs';
  tabs: Array<{ label: string; blocks: GenUiNode[] }>;
}
export interface KvNode {
  type: 'kv';
  items: Array<{ label: string; value: string }>;
}
export interface CodeNode {
  type: 'code';
  lang?: string;
  code: string;
}
export interface ActionsNode {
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
export interface FormNode {
  type: 'form';
  id: string;
  title?: string;
  description?: string;
  fields: FormField[];
  submitLabel: string;
}

export interface CarouselNode {
  type: 'carousel';
  label?: string;
  items: Array<{ title: string; text?: string; badge?: string; tone?: GenUiTone }>;
}
export interface GalleryNode {
  type: 'gallery';
  columns?: 2 | 3 | 4;
  images: Array<{ src: string; alt: string; caption?: string }>;
}
export interface FlowNode {
  type: 'flow';
  title?: string;
  direction?: 'vertical' | 'horizontal';
  steps: Array<{ title: string; text?: string; tone?: GenUiTone }>;
}
export interface QuizNode {
  type: 'quiz';
  id: string;
  question: string;
  options: Array<{ id: string; label: string; correct?: boolean }>;
  explanation?: string;
}
export interface FlashcardsNode {
  type: 'flashcards';
  id: string;
  title?: string;
  cards: Array<{ front: string; back: string }>;
}
export interface MathNode {
  type: 'math';
  expression: string;
  display?: boolean;
}
export interface FileNode {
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

/** Structured user interaction sent back into the conversation. */
export type GenUiAction =
  | { kind: 'prompt'; prompt: string }
  | { kind: 'state'; nodeId: string; nodeType: string; payload: Record<string, unknown> };

export interface GenUiProps {
  onAction: (action: GenUiAction) => void;
  isAr: boolean;
}

export const TONE_CLASS: Record<GenUiTone, { text: string; bg: string; ring: string; solid: string }> = {
  emerald: {
    text: 'text-emerald-700 dark:text-emerald-300',
    bg: 'bg-emerald-50/80 dark:bg-emerald-950/40',
    ring: 'ring-emerald-200/70 dark:ring-emerald-500/25',
    solid: '#059669',
  },
  amber: {
    text: 'text-amber-700 dark:text-amber-300',
    bg: 'bg-amber-50/80 dark:bg-amber-950/40',
    ring: 'ring-amber-200/70 dark:ring-amber-500/25',
    solid: '#d97706',
  },
  rose: {
    text: 'text-rose-700 dark:text-rose-300',
    bg: 'bg-rose-50/80 dark:bg-rose-950/40',
    ring: 'ring-rose-200/70 dark:ring-rose-500/25',
    solid: '#e11d48',
  },
  slate: {
    text: 'text-slate-700 dark:text-slate-300',
    bg: 'bg-slate-100/80 dark:bg-white/5',
    ring: 'ring-slate-200/70 dark:ring-white/10',
    solid: '#64748b',
  },
  sky: {
    text: 'text-sky-700 dark:text-sky-300',
    bg: 'bg-sky-50/80 dark:bg-sky-950/40',
    ring: 'ring-sky-200/70 dark:ring-sky-500/25',
    solid: '#0284c7',
  },
};

export function isGenUiNode(value: unknown): value is GenUiNode {
  return Boolean(value && typeof value === 'object' && typeof (value as { type?: unknown }).type === 'string');
}
