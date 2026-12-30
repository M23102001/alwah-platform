import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  Command,
  LayoutDashboard,
  ListChecks,
  Sparkles,
  UserCog,
  Wallet,
  Wand2,
} from 'lucide-react';
import { Avatar } from '../components/ai/Avatar';
import { CommandPalette, type PaletteCommand } from '../components/ai/CommandPalette';
import { Composer } from '../components/ai/Composer';
import { HistoryDrawer, type ConversationSummary } from '../components/ai/HistoryDrawer';
import { Markdown } from '../components/ai/Markdown';
import { MessageActions } from '../components/ai/MessageActions';
import { OperationsTimeline } from '../components/ai/OperationsTimeline';
import { ProfileDialog } from '../components/ai/ProfileDialog';
import { ToolsDrawer } from '../components/ai/ToolsDrawer';
import { slimAttachment } from '../components/ai/attachments';
import { useAgentPreferences } from '../hooks/useAgentPreferences';
import { useAuth } from '../hooks/useAuth';
import { useThemeAndLang } from '../hooks/useThemeAndLang';
import { useToast } from '../hooks/useToast';
import { DashboardLayout } from '../layouts/DashboardLayout';
import {
  aiApi,
  streamAgent,
  type AgentAttachment,
  type AgentMode,
  type AgentOperation,
  type AgentStreamEvent,
  type AgentToolInfo,
  type AiStatus,
} from '../services/ai.api';
import { extractAttachmentsLocally } from '../services/ocr.client';
import { GenUiRenderer } from '../components/genui/GenUiRenderer';
import type { GenUiAction, GenUiNode } from '../components/genui/types';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  operations: AgentOperation[];
  plan: string[];
  suggestions?: string[];
  blocks?: GenUiNode[];
  attachments?: AgentAttachment[];
  status: 'streaming' | 'done' | 'error';
  provider?: string;
  feedback?: 'up' | 'down';
  createdAt: number;
}

interface Conversation {
  id: string;
  title: string;
  mode: AgentMode;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

const STORAGE_PREFIX = 'alwah_agent_threads_v2';
const MAX_THREADS = 40;

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function emptyConversation(mode: AgentMode = 'qa'): Conversation {
  return { id: uid('thread'), title: '', mode, createdAt: Date.now(), updatedAt: Date.now(), messages: [] };
}

const SUGGESTIONS: Array<{
  mode: AgentMode;
  icon: typeof Sparkles;
  ar: { title: string; prompt: string };
  en: { title: string; prompt: string };
}> = [
  {
    mode: 'analyst',
    icon: LayoutDashboard,
    ar: {
      title: 'ملخص تشغيلي للأكاديمية اليوم',
      prompt: 'اعطني ملخص تشغيلي كامل للأكاديمية اليوم: الطلاب والحلقات والحضور والمالية، مع أهم 3 ملاحظات.',
    },
    en: {
      title: "Today's operating summary",
      prompt: 'Give me a full operating summary for the academy today: students, circles, attendance and finances, with the top 3 insights.',
    },
  },
  {
    mode: 'qa',
    icon: CalendarCheck,
    ar: { title: 'من غاب اليوم؟', prompt: 'من حضر اليوم ومن غاب؟ واعمل لي قائمة بالغائبين.' },
    en: { title: 'Who is absent today?', prompt: 'Who attended today and who is absent? Build me an absentee list.' },
  },
  {
    mode: 'qa',
    icon: Wand2,
    ar: {
      title: 'تقرير طالب شامل',
      prompt: 'اعمل لي تقريراً شاملاً عن الطالب يوسف أحمد: التسميعات والاختبارات والحضور والرسوم.',
    },
    en: {
      title: 'Full student report',
      prompt: 'Build a full report for the student Youssef Ahmed: recitations, exams, attendance and fees.',
    },
  },
  {
    mode: 'coach',
    icon: BookOpen,
    ar: {
      title: 'خطة حفظ مؤرخة',
      prompt: 'اعمل لي خطة حفظ مؤرخة لسورة الملك كاملة، 5 آيات يومياً، مع مراجعة يومية.',
    },
    en: {
      title: 'Dated memorization plan',
      prompt: 'Build a dated memorization plan for Surah Al-Mulk, 5 verses per day, with daily revision.',
    },
  },
  {
    mode: 'tafsir',
    icon: Sparkles,
    ar: {
      title: 'آيات وتفسير معتمد',
      prompt: 'استخرج لي آيات سورة العصر مع تفسير معتمد من المكتبة العلمية للأكاديمية.',
    },
    en: {
      title: 'Verses + verified tafsir',
      prompt: 'Extract the verses of Surah Al-Asr with a verified tafsir from the academy knowledge library.',
    },
  },
  {
    mode: 'qa',
    icon: Wallet,
    ar: {
      title: 'ميزانية الشهر',
      prompt: 'راجع مالية الشهر: الإيرادات والمصروفات والصافي، وأين أكبر بند مصروفات؟',
    },
    en: {
      title: 'Monthly budget',
      prompt: 'Review this month finances: income, expenses, net, and the biggest expense category.',
    },
  },
];

const CAPABILITIES = [
  { icon: LayoutDashboard, ar: 'تحليل بيانات الأكاديمية', en: 'Academy analytics' },
  { icon: BookOpen, ar: 'المصحف والتفسير', en: 'Mushaf & tafsir' },
  { icon: CalendarCheck, ar: 'الحضور والغياب', en: 'Attendance' },
  { icon: Wallet, ar: 'المالية والرسوم', en: 'Finance & fees' },
];

export function AssistantPage() {
  const { lang } = useThemeAndLang();
  const isAr = lang === 'ar';
  const { user } = useAuth();
  const { showToast } = useToast();
  const { prefs, update } = useAgentPreferences(user?.id);

  const [conversations, setConversations] = useState<Conversation[]>(() => [emptyConversation()]);
  const [activeId, setActiveId] = useState<string>('');
  const [mode, setMode] = useState<AgentMode>('qa');
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<AgentAttachment[]>([]);
  const [running, setRunning] = useState(false);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [tools, setTools] = useState<AgentToolInfo[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const stickRef = useRef(true);

  const storageKey = `${STORAGE_PREFIX}:${user?.id ?? 'guest'}`;

  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeId) ?? conversations[0] ?? null,
    [conversations, activeId]
  );

  const summaries: ConversationSummary[] = useMemo(
    () =>
      conversations
        .filter((conversation) => conversation.messages.length > 0)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((conversation) => ({
          id: conversation.id,
          title: conversation.title || (isAr ? 'محادثة جديدة' : 'New conversation'),
          updatedAt: conversation.updatedAt,
          count: conversation.messages.length,
        })),
    [conversations, isAr]
  );

  useEffect(() => {
    if (!user) return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Conversation[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const restored = parsed.map((conversation) => ({
            ...conversation,
            messages: (conversation.messages ?? []).map((message) => ({
              ...message,
              status: message.status === 'streaming' ? ('done' as const) : message.status,
              operations: message.operations ?? [],
              plan: message.plan ?? [],
            })),
          }));
          setConversations(restored);
          setActiveId(restored[0]?.id ?? '');
          const firstMode = restored[0]?.mode;
          if (firstMode) setMode(firstMode);
        }
      }
    } catch {
      // corrupted storage — start fresh
    }
    setHydrated(true);
  }, [user, storageKey]);

  useEffect(() => {
    if (!hydrated || !user) return;
    const payload = conversations
      .filter((conversation) => conversation.messages.length > 0)
      .slice(0, MAX_THREADS)
      .map((conversation) => ({
        ...conversation,
        messages: conversation.messages.map((message) => ({
          ...message,
          attachments: message.attachments?.map(slimAttachment),
        })),
      }));
    try {
      localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // quota exceeded — best effort
    }
  }, [conversations, hydrated, user, storageKey]);

  useEffect(() => {
    aiApi.status().then(setStatus).catch(() => setStatus(null));
    aiApi
      .tools()
      .then((data) => setTools(data.tools))
      .catch(() => setTools([]));
  }, []);

  useEffect(() => {
    if (activeId && conversations.some((conversation) => conversation.id === activeId)) return;
    const first = conversations[0];
    if (first) setActiveId(first.id);
  }, [activeId, conversations]);

  useEffect(() => {
    if (!stickRef.current) return;
    const node = scrollRef.current;
    if (!node) return;
    node.scrollTo({ top: node.scrollHeight, behavior: 'smooth' });
  }, [activeConversation?.messages, running]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const meta = event.metaKey || event.ctrlKey;
      if (!meta) return;
      const key = event.key.toLowerCase();
      if (key === 'k') {
        event.preventDefault();
        setPaletteOpen(true);
      } else if (key === 'j') {
        event.preventDefault();
        setHistoryOpen((value) => !value);
      } else if (key === 'u') {
        event.preventDefault();
        setProfileOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const patchMessage = useCallback(
    (conversationId: string, messageId: string, updater: (message: ChatMessage) => ChatMessage) => {
      setConversations((prev) =>
        prev.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                updatedAt: Date.now(),
                messages: conversation.messages.map((message) =>
                  message.id === messageId ? updater(message) : message
                ),
              }
            : conversation
        )
      );
    },
    []
  );

  const applyOperation = useCallback(
    (conversationId: string, messageId: string, event: Extract<AgentStreamEvent, { type: 'step' }>) => {
      patchMessage(conversationId, messageId, (message) => {
        const nextOperation: AgentOperation = {
          id: event.id,
          title: event.title,
          status: event.status,
          detail: event.detail,
          icon: event.icon,
          preview: event.preview,
          output: event.output,
          durationMs: event.duration_ms,
        };
        const existingIndex = message.operations.findIndex((operation) => operation.id === event.id);
        const operations = [...message.operations];
        if (existingIndex >= 0) {
          const previous = operations[existingIndex];
          operations[existingIndex] = {
            ...nextOperation,
            icon: nextOperation.icon ?? previous?.icon,
            title: nextOperation.title || previous?.title || '',
            output: nextOperation.output ?? previous?.output,
          };
        } else {
          operations.push(nextOperation);
        }
        return { ...message, operations };
      });
    },
    [patchMessage]
  );

  const newConversation = useCallback(() => {
    const fresh = emptyConversation(mode);
    setConversations((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setInput('');
    setAttachments([]);
    setEditingId(null);
  }, [mode]);

  const deleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => {
        const remaining = prev.filter((conversation) => conversation.id !== id);
        return remaining.length > 0 ? remaining : [emptyConversation(mode)];
      });
    },
    [mode]
  );

  const sendMessage = useCallback(
    async (raw: string) => {
      if (running) return;
      const text = raw.trim();
      let files = attachments;
      if (!text && files.length === 0) return;

      if (files.some((file) => file.kind !== 'text' && !file.text)) {
        setOcrBusy(true);
        try {
          const local = await extractAttachmentsLocally(files, lang);
          files = local.attachments;
          if (local.extracted > 0) {
            showToast(
              isAr ? `تم استخراج النص من ${local.extracted} مرفق` : `Text extracted from ${local.extracted} file(s)`,
              'success'
            );
          }
        } catch {
          showToast(isAr ? 'تعذّر استخراج نص من المرفق' : 'Could not extract text from the attachment', 'error');
        } finally {
          setOcrBusy(false);
        }
      }

      const target = activeConversation ?? emptyConversation(mode);
      const conversationId = target.id;
      if (!conversations.some((conversation) => conversation.id === conversationId)) {
        setConversations((prev) => [target, ...prev]);
        setActiveId(conversationId);
      }

      const baseMessages = editingId
        ? target.messages.slice(0, Math.max(0, target.messages.findIndex((message) => message.id === editingId)))
        : target.messages;

      const userMessage: ChatMessage = {
        id: uid('msg'),
        role: 'user',
        text,
        operations: [],
        plan: [],
        attachments: files.length > 0 ? files : undefined,
        status: 'done',
        createdAt: Date.now(),
      };
      const assistantMessage: ChatMessage = {
        id: uid('msg'),
        role: 'model',
        text: '',
        operations: [],
        plan: [],
        status: 'streaming',
        createdAt: Date.now(),
      };

      const history = baseMessages
        .filter((message) => message.status !== 'error' && message.text.trim().length > 0)
        .slice(-10)
        .map((message) => ({ role: message.role, text: message.text }));

      setConversations((prev) =>
        prev.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                title:
                  conversation.title ||
                  (text || (isAr ? 'طلب قراءة مرفق' : 'Attachment request')).slice(0, 64),
                mode,
                updatedAt: Date.now(),
                messages: [...baseMessages, userMessage, assistantMessage],
              }
            : conversation
        )
      );

      setInput('');
      setAttachments([]);
      setEditingId(null);
      setRunning(true);
      stickRef.current = true;

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        await streamAgent(
          {
            message: text || (isAr ? 'اقرأ المرفقات وحللها' : 'Read and analyse the attachments'),
            lang,
            mode,
            history,
            attachments: files,
          },
          (event) => {
            if (event.type === 'start') {
              patchMessage(conversationId, assistantMessage.id, (message) => ({
                ...message,
                provider: event.provider,
              }));
            } else if (event.type === 'plan') {
              patchMessage(conversationId, assistantMessage.id, (message) => ({
                ...message,
                plan: event.steps.map((step) => step.title),
              }));
            } else if (event.type === 'step') {
              applyOperation(conversationId, assistantMessage.id, event);
            } else if (event.type === 'suggestions') {
              patchMessage(conversationId, assistantMessage.id, (message) => ({
                ...message,
                suggestions: event.items,
              }));
            } else if (event.type === 'ui') {
              patchMessage(conversationId, assistantMessage.id, (message) => ({
                ...message,
                blocks: [...(message.blocks ?? []), ...event.blocks],
              }));
            } else if (event.type === 'delta') {
              patchMessage(conversationId, assistantMessage.id, (message) => ({
                ...message,
                text: message.text + event.text,
              }));
            } else if (event.type === 'done') {
              patchMessage(conversationId, assistantMessage.id, (message) => ({
                ...message,
                text: event.text,
                status: 'done',
                provider: event.provider,
              }));
            } else if (event.type === 'error') {
              patchMessage(conversationId, assistantMessage.id, (message) => ({
                ...message,
                status: 'error',
                text: message.text || event.message,
              }));
            }
          },
          controller.signal
        );
      } catch (err) {
        const aborted = err instanceof DOMException && err.name === 'AbortError';
        patchMessage(conversationId, assistantMessage.id, (message) => ({
          ...message,
          status: aborted ? 'done' : 'error',
          text:
            message.text ||
            (aborted
              ? isAr
                ? 'تم إيقاف التشغيل.'
                : 'Run stopped.'
              : isAr
              ? 'تعذّر تشغيل الوكيل، حاول مرة أخرى.'
              : 'The agent could not run, please retry.'),
        }));
        if (!aborted) {
          showToast(err instanceof Error ? err.message : isAr ? 'خطأ في الاتصال' : 'Connection error', 'error');
        }
      } finally {
        patchMessage(conversationId, assistantMessage.id, (message) =>
          message.status === 'streaming' ? { ...message, status: 'done' } : message
        );
        setRunning(false);
        abortRef.current = null;
      }
    },
    [
      activeConversation,
      applyOperation,
      attachments,
      conversations,
      editingId,
      isAr,
      lang,
      mode,
      patchMessage,
      running,
      showToast,
    ]
  );

  const stopRun = useCallback(() => abortRef.current?.abort(), []);

  const copyMessage = useCallback(
    async (message: ChatMessage) => {
      try {
        await navigator.clipboard.writeText(message.text);
        setCopiedId(message.id);
        setTimeout(() => setCopiedId(null), 1500);
      } catch {
        showToast(isAr ? 'تعذّر النسخ' : 'Copy failed', 'error');
      }
    },
    [isAr, showToast]
  );

  const speakMessage = useCallback(
    (message: ChatMessage) => {
      if (!('speechSynthesis' in window)) {
        showToast(isAr ? 'المتصفح لا يدعم القراءة الصوتية' : 'Speech is not supported', 'error');
        return;
      }
      window.speechSynthesis.cancel();
      if (speakingId === message.id) {
        setSpeakingId(null);
        return;
      }
      const clean = message.text.replace(/[#*_`>]/g, '').replace(/﴿|﴾/g, '');
      const utterance = new SpeechSynthesisUtterance(clean.slice(0, 3200));
      utterance.lang = isAr ? 'ar-SA' : 'en-GB';
      utterance.rate = 0.95;
      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);
      setSpeakingId(message.id);
      window.speechSynthesis.speak(utterance);
    },
    [isAr, showToast, speakingId]
  );

  const deleteMessage = useCallback(
    (messageId: string) => {
      if (!activeConversation) return;
      setConversations((prev) =>
        prev.map((conversation) =>
          conversation.id === activeConversation.id
            ? {
                ...conversation,
                messages: conversation.messages.filter((message) => message.id !== messageId),
              }
            : conversation
        )
      );
    },
    [activeConversation]
  );

  const startEdit = useCallback((message: ChatMessage) => {
    setEditingId(message.id);
    setInput(message.text);
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  const quoteMessage = useCallback((message: ChatMessage) => {
    setInput((prev) => `${prev ? `${prev}\n\n` : ''}> ${message.text.split('\n').join('\n> ')}\n\n`);
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  const exportConversation = useCallback(() => {
    if (!activeConversation) return;
    const lines = activeConversation.messages.map((message) =>
      [
        `## ${message.role === 'user' ? (isAr ? 'المستخدم' : 'User') : isAr ? 'وكيل أَلْوَاح' : 'Alwah Agent'}`,
        message.plan.length > 0 ? `> ${isAr ? 'الخطة' : 'Plan'}: ${message.plan.join(' → ')}` : '',
        message.operations.length > 0
          ? message.operations
              .map(
                (operation) =>
                  `> ${operation.title} — ${operation.status}${operation.detail ? ` — ${operation.detail}` : ''}`
              )
              .join('\n')
          : '',
        '',
        message.text,
      ]
        .filter(Boolean)
        .join('\n')
    );
    const blob = new Blob([`# ${activeConversation.title || 'Alwah Agent'}\n\n${lines.join('\n\n---\n\n')}`], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `alwah-agent-${activeConversation.id}.md`;
    link.click();
    URL.revokeObjectURL(url);
  }, [activeConversation, isAr]);

  const paletteCommands: PaletteCommand[] = useMemo(() => {
    const groups = isAr ? 'أوامر سريعة' : 'Quick actions';
    const prompts = isAr ? 'أسئلة جاهزة' : 'Ready prompts';
    const base: PaletteCommand[] = [
      { id: 'new', label: isAr ? 'محادثة جديدة' : 'New conversation', group: groups, run: newConversation },
      {
        id: 'history',
        label: isAr ? 'فتح سجل المحادثات' : 'Open chat history',
        hint: 'Ctrl/⌘ + J',
        group: groups,
        run: () => setHistoryOpen(true),
      },
      { id: 'tools', label: isAr ? 'أدوات الوكيل' : 'Agent tools', group: groups, run: () => setToolsOpen(true) },
      {
        id: 'avatar',
        label: isAr ? 'تخصيص الصور الشخصية' : 'Customise avatars',
        hint: 'Ctrl/⌘ + U',
        group: groups,
        run: () => setProfileOpen(true),
      },
      {
        id: 'export',
        label: isAr ? 'تصدير المحادثة' : 'Export conversation',
        group: groups,
        run: exportConversation,
      },
    ];
    const quick = SUGGESTIONS.map((suggestion) => {
      const copy = isAr ? suggestion.ar : suggestion.en;
      return {
        id: `prompt-${copy.title}`,
        label: copy.title,
        hint: copy.prompt,
        group: prompts,
        run: () => void sendMessage(copy.prompt),
      };
    });
    return [...base, ...quick];
  }, [exportConversation, isAr, newConversation, sendMessage]);

  const providerLabel = status?.has_gemini
    ? 'Gemini 2.5 Flash'
    : status?.has_workers_ai
    ? 'Workers AI'
    : isAr
    ? 'وكيل بيانات أَلْوَاح'
    : 'Alwah Data Agent';
  const visionEnabled = Boolean(status?.vision);
  const messages = activeConversation?.messages ?? [];
  const lastMessage = messages.length > 0 ? messages[messages.length - 1] : undefined;
  const currentOperation = lastMessage?.operations.find((operation) => operation.status === 'running');
  const showThinking = running && lastMessage?.role === 'model' && !lastMessage.text;
  const userName = user?.name ?? (isAr ? 'أنت' : 'You');

  const regenerate = () => {
    const lastUser = [...messages].reverse().find((message) => message.role === 'user');
    if (lastUser) void sendMessage(lastUser.text);
  };

  /** Turns a component state payload into one readable line for the transcript. */
function formatStateMessage(action: Extract<GenUiAction, { kind: 'state' }>, isAr: boolean): string {
  const payload = action.payload;
  const pick = (key: string) => (typeof payload[key] === 'string' ? (payload[key] as string) : '');

  if (action.nodeType === 'quiz') {
    const verdict = payload.correct === true ? (isAr ? 'صحيحة' : 'correct') : isAr ? 'غير صحيحة' : 'incorrect';
    return isAr
      ? `أجبت عن الاختبار: «${pick('question')}» → ${pick('answer')} (${verdict}). اقترح ما أدرسه بعد ذلك.`
      : `I answered the quiz: “${pick('question')}” → ${pick('answer')} (${verdict}). Suggest what to study next.`;
  }

  if (action.nodeType === 'checklist') {
    const completed = Array.isArray(payload.completed) ? payload.completed.length : 0;
    const total = typeof payload.total === 'number' ? payload.total : 0;
    return isAr
      ? `تقدّمي في «${pick('title') || action.nodeId}»: ${completed}/${total} عنصرًا. راجع الخطة واقترح التالي.`
      : `My progress on “${pick('title') || action.nodeId}”: ${completed}/${total}. Review the plan and suggest the next step.`;
  }

  if (action.nodeType === 'form') {
    const entries = Object.entries(payload)
      .map(([key, value]) => `${key}: ${String(value)}`)
      .join(' · ');
    return isAr ? `بيانات النموذج (${action.nodeId}): ${entries}` : `Form submission (${action.nodeId}): ${entries}`;
  }

  return isAr
    ? `تحديث من عنصر تفاعلي (${action.nodeType}): ${JSON.stringify(payload)}`
    : `Interactive component update (${action.nodeType}): ${JSON.stringify(payload)}`;
}

/** GenUI interactions become ordinary conversation turns with a structured payload. */
  const handleGenUiAction = useCallback(
    (action: GenUiAction) => {
      if (running) return;
      if (action.kind === 'prompt') {
        void sendMessage(action.prompt);
        return;
      }
      const text = formatStateMessage(action, isAr);
      void sendMessage(text);
    },
    [running, sendMessage, isAr]
  );

  return (
    <DashboardLayout>
      <div className="relative flex h-[calc(100dvh-57px)] min-h-[560px] flex-col overflow-hidden bg-[#FAF8F4] dark:bg-[#050D0A]">
        <div className="alwah-agent-grid-bg pointer-events-none absolute inset-0 opacity-70" />
        <div className="alwah-aurora-blob -top-24 start-1/4 h-64 w-64 bg-emerald-400/20" />
        <div className="alwah-aurora-blob bottom-0 end-16 h-56 w-56 bg-amber-300/20" style={{ animationDelay: '4s' }} />
        <div className="alwah-aurora-blob bottom-24 start-10 h-40 w-40 bg-teal-300/15" style={{ animationDelay: '8s' }} />

        <HistoryDrawer
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          onOpen={() => setHistoryOpen(true)}
          conversations={summaries}
          activeId={activeConversation?.id ?? ''}
          onSelect={setActiveId}
          onNew={newConversation}
          onDelete={deleteConversation}
          isAr={isAr}
        />

        <header className="relative z-20 flex items-center gap-2 border-b border-slate-200/60 bg-white/45 px-3 py-1.5 backdrop-blur-xl dark:border-white/8 dark:bg-[#050D0A]/60 sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Avatar choice={prefs.aiAvatar} size={26} className="alwah-glow" />
            <div className="flex min-w-0 items-baseline gap-2">
              <h1 className="truncate text-[12px] font-extrabold text-slate-900 dark:text-white">
                {isAr ? 'وكيل أَلْوَاح' : 'Alwah Agent'}
              </h1>
              <span className="hidden items-center gap-1 truncate text-[9.5px] text-slate-400 sm:flex dark:text-slate-500">
                <span className="inline-flex h-1 w-1 rounded-full bg-emerald-500" />
                {providerLabel}
                <span>·</span>
                {visionEnabled ? (isAr ? 'OCR' : 'OCR') : isAr ? 'OCR off' : 'OCR off'}
                {tools.length > 0 && (
                  <>
                    <span>·</span>
                    {tools.length} {isAr ? 'أداة' : 'tools'}
                  </>
                )}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden items-center gap-1 rounded-lg border border-slate-200/80 px-1.5 py-1 text-[10px] font-extrabold text-slate-500 transition hover:border-emerald-400 hover:text-emerald-700 md:flex dark:border-white/10 dark:text-slate-400"
              title="Ctrl/⌘ + K"
            >
              <Command className="h-3 w-3" />
              <kbd className="text-[9px] text-slate-400">K</kbd>
            </button>
            <button
              type="button"
              onClick={() => setToolsOpen(true)}
              className="rounded-lg border border-slate-200/80 p-1 text-slate-500 transition hover:border-emerald-400 hover:text-emerald-700 dark:border-white/10 dark:text-slate-400"
              title={isAr ? 'أدوات الوكيل' : 'Agent tools'}
            >
              <ListChecks className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="rounded-full p-0.5 transition hover:ring-2 hover:ring-emerald-400/60"
              title={isAr ? 'تخصيص الصور' : 'Customise avatars'}
            >
              <Avatar choice={prefs.userAvatar} size={24} />
            </button>
          </div>
        </header>

        <div
          ref={scrollRef}
          onScroll={() => {
            const node = scrollRef.current;
            if (!node) return;
            stickRef.current = node.scrollHeight - node.scrollTop - node.clientHeight < 90;
          }}
          className={`alwah-agent-scroll relative z-10 min-h-0 flex-1 overflow-y-auto px-3 pt-5 sm:px-6 lg:px-10 ${
            messages.length > 0 ? 'pb-[190px]' : 'pb-6'
          }`}
        >
          {messages.length === 0 ? (
            <div className="alwah-fade-up mx-auto flex w-full max-w-4xl flex-col items-center gap-6 py-6 text-center">
              <div className="alwah-pop relative flex h-20 w-20 items-center justify-center">
                <Avatar choice={prefs.aiAvatar} size={80} className="alwah-glow" />
              </div>

              <div className="space-y-2">
                <h2 className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
                  {isAr ? 'أهلاً بك، أنا وكيل أَلْوَاح' : 'Welcome, I am the Alwah agent'}
                </h2>
                <p className="mx-auto max-w-2xl text-[13px] leading-6 text-slate-500 dark:text-slate-400">
                  {isAr
                    ? 'أنفّذ عمليات حقيقية على بيانات الأكاديمية وأعرض اسم كل عملية خطوة بخطوة، أقرأ الصور وملفات PDF بالـ OCR، وأبني التقارير وخطط الحفظ.'
                    : 'I run real operations on academy data, show every operation name step by step, read images and PDFs with OCR, and build reports and memorization plans.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {CAPABILITIES.map((capability) => (
                  <span
                    key={capability.ar}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-white/70 px-2.5 py-1 text-[10.5px] font-bold text-emerald-800 backdrop-blur dark:border-emerald-500/25 dark:bg-emerald-950/40 dark:text-emerald-200"
                  >
                    <capability.icon className="h-3 w-3" />
                    {isAr ? capability.ar : capability.en}
                  </span>
                ))}
              </div>

              <div className="grid w-full gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {SUGGESTIONS.map((suggestion, index) => {
                  const Icon = suggestion.icon;
                  const copy = isAr ? suggestion.ar : suggestion.en;
                  return (
                    <button
                      key={copy.title}
                      type="button"
                      onClick={() => void sendMessage(copy.prompt)}
                      className="alwah-fade-up group flex items-start gap-2.5 rounded-2xl border border-slate-200/80 bg-white/80 p-3 text-start transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-lg hover:shadow-emerald-900/5 dark:border-white/10 dark:bg-white/5"
                      style={{ animationDelay: `${index * 55}ms` }}
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 transition group-hover:bg-emerald-600 group-hover:text-white dark:bg-emerald-900/50 dark:text-emerald-200">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[12.5px] font-extrabold text-slate-800 dark:text-slate-100">
                          {copy.title}
                        </span>
                        <span className="mt-0.5 block text-[11px] leading-5 text-slate-500 dark:text-slate-400">
                          {copy.prompt}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mx-auto w-full max-w-[1500px] space-y-5 px-1">
              {messages.map((message) =>
                message.role === 'user' ? (
                  <div key={message.id} className="alwah-fade-up flex justify-end gap-2.5">
                    <div className="max-w-[85%]">
                      <div className="rounded-2xl rounded-ee-md bg-gradient-to-br from-emerald-700 to-emerald-900 px-4 py-2.5 text-[13px] leading-6 text-white shadow-md shadow-emerald-900/20">
                        <span className="whitespace-pre-wrap">{message.text}</span>
                      </div>
                      {message.attachments && message.attachments.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap justify-end gap-1.5">
                          {message.attachments.map((attachment) => (
                            <span
                              key={attachment.id}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200/70 bg-emerald-50/80 px-2 py-1 text-[10.5px] font-bold text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-950/40 dark:text-emerald-200"
                            >
                              {attachment.name}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="flex justify-end">
                        <MessageActions
                          role="user"
                          isAr={isAr}
                          copied={copiedId === message.id}
                          handlers={{
                            onCopy: () => void copyMessage(message),
                            onEdit: () => startEdit(message),
                            onQuote: () => quoteMessage(message),
                            onDelete: () => deleteMessage(message.id),
                          }}
                        />
                      </div>
                    </div>
                    <Avatar choice={prefs.userAvatar} size={32} />
                  </div>
                ) : (
                  <div key={message.id} className="alwah-fade-up w-full">
                    <div className="min-w-0 w-full">
                      <div className="mb-1 flex flex-wrap items-center gap-2 text-[10.5px] text-slate-400">
                        <span className="font-extrabold text-slate-700 dark:text-slate-200">
                          {isAr ? 'وكيل أَلْوَاح' : 'Alwah Agent'}
                        </span>
                        {message.provider && (
                          <span className="rounded-full bg-emerald-100/80 px-2 py-0.5 text-[9.5px] font-extrabold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">
                            {message.provider}
                          </span>
                        )}
                        {message.status === 'error' && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[9.5px] font-extrabold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                            {isAr ? 'خطأ' : 'error'}
                          </span>
                        )}
                        <span>
                          {new Date(message.createdAt).toLocaleTimeString(isAr ? 'ar-EG' : 'en-GB', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <OperationsTimeline
                        operations={message.operations}
                        plan={message.plan}
                        running={message.status === 'streaming'}
                        lang={lang}
                      />

                      {message.blocks && message.blocks.length > 0 && (
                        <div className="alwah-fade-up">
                          <GenUiRenderer blocks={message.blocks} onAction={handleGenUiAction} isAr={isAr} />
                        </div>
                      )}

                      {showThinking && message.id === lastMessage?.id && (
                        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200/60 bg-white/70 px-3 py-2.5 dark:border-emerald-500/20 dark:bg-emerald-950/30">
                          <Sparkles className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-300" />
                          <span className="text-[12px] font-bold text-slate-600 dark:text-slate-300">
                            {currentOperation
                              ? currentOperation.title
                              : isAr
                              ? 'أفكر في الخطوة التالية…'
                              : 'Thinking about the next step…'}
                          </span>
                          <span className="alwah-typing ms-1 inline-flex gap-1 text-emerald-500">
                            <span />
                            <span />
                            <span />
                          </span>
                        </div>
                      )}

                      {message.text && (
                        <div className="rounded-2xl border border-slate-200/70 bg-white/85 px-4 py-3 text-[13px] leading-7 text-slate-800 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/5 dark:text-slate-100">
                          <Markdown text={message.text} />
                          {message.status === 'streaming' && <span className="alwah-cursor" />}
                        </div>
                      )}

                      {message.suggestions && message.suggestions.length > 0 && message.status !== 'streaming' && (
                        <div className="alwah-fade-in mt-2 flex flex-wrap gap-1.5">
                          {message.suggestions.map((suggestion) => (
                            <button
                              key={suggestion}
                              type="button"
                              onClick={() => void sendMessage(suggestion)}
                              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-[10.5px] font-bold text-emerald-800 transition hover:-translate-y-0.5 hover:border-emerald-400 hover:bg-emerald-100 dark:border-emerald-500/25 dark:bg-emerald-950/40 dark:text-emerald-200"
                            >
                              <Sparkles className="h-2.5 w-2.5" />
                              {suggestion}
                            </button>
                          ))}
                        </div>
                      )}

                      {message.status !== 'streaming' && message.text && (
                        <MessageActions
                          role="model"
                          isAr={isAr}
                          copied={copiedId === message.id}
                          feedback={message.feedback ?? null}
                          handlers={{
                            onCopy: () => void copyMessage(message),
                            onRegenerate: message.id === lastMessage?.id ? regenerate : undefined,
                            onRead: () => speakMessage(message),
                            onFeedback: (rating) =>
                              setConversations((prev) =>
                                prev.map((conversation) =>
                                  conversation.id === activeConversation?.id
                                    ? {
                                        ...conversation,
                                        messages: conversation.messages.map((item) =>
                                          item.id === message.id
                                            ? { ...item, feedback: item.feedback === rating ? undefined : rating }
                                            : item
                                        ),
                                      }
                                    : conversation
                                )
                              ),
                            onDelete: () => deleteMessage(message.id),
                            onExport: exportConversation,
                          }}
                        />
                      )}
                      {speakingId === message.id && (
                        <p className="mt-1 inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-300">
                          <span className="alwah-typing inline-flex gap-0.5">
                            <span />
                            <span />
                            <span />
                          </span>
                          {isAr ? 'جارٍ القراءة الصوتية…' : 'Reading aloud…'}
                        </p>
                      )}
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-3 pb-3 pt-1 sm:px-6 lg:px-10">
          <div className="pointer-events-none absolute inset-x-0 -top-16 bottom-0 bg-gradient-to-t from-[#FAF8F4]/45 via-[#FAF8F4]/15 to-transparent dark:from-[#050D0A]/55 dark:via-[#050D0A]/20" />
          <div className="pointer-events-auto relative mx-auto max-w-4xl">
            <Composer
              text={input}
              onTextChange={setInput}
              attachments={attachments}
              onAttachmentsChange={setAttachments}
              onSend={(value) => void sendMessage(value)}
              onStop={stopRun}
              running={running}
              readingAttachment={ocrBusy}
              lang={lang}
              mode={mode}
              onModeChange={setMode}
              visionEnabled={visionEnabled}
              registerRef={(element) => {
                inputRef.current = element;
              }}
              onNotice={(message) => showToast(message, 'info')}
              editing={Boolean(editingId)}
              onCancelEdit={() => {
                setEditingId(null);
                setInput('');
              }}
            />
            <p className="mt-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-[10px] text-slate-400">
              <span>{isAr ? 'كل عملية ينفّذها الوكيل مسجلة ويمكن مراجعتها.' : 'Every operation is logged for review.'}</span>
              <span className="hidden items-center gap-1 sm:flex">
                <Command className="h-2.5 w-2.5" /> K {isAr ? 'للأوامر' : 'commands'}
              </span>
              <span className="hidden items-center gap-1 sm:flex">
                <UserCog className="h-2.5 w-2.5" /> U {isAr ? 'للصور' : 'avatars'}
              </span>
            </p>
          </div>
        </div>

        <ProfileDialog
          open={profileOpen}
          onClose={() => setProfileOpen(false)}
          userAvatar={prefs.userAvatar}
          aiAvatar={prefs.aiAvatar}
          onUserAvatar={(choice) => update({ userAvatar: choice })}
          onAiAvatar={(choice) => update({ aiAvatar: choice })}
          userName={userName}
          isAr={isAr}
        />

        <ToolsDrawer
          open={toolsOpen}
          onClose={() => setToolsOpen(false)}
          tools={tools}
          isAr={isAr}
          onRun={(prompt) => void sendMessage(prompt)}
        />

        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          commands={paletteCommands}
          isAr={isAr}
        />
      </div>
    </DashboardLayout>
  );
}
