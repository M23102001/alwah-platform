import { useEffect, useRef, useState, type ChangeEvent, type ClipboardEvent, type DragEvent, type FormEvent } from 'react';
import {
  ArrowUp,
  FileText,
  Image as ImageIcon,
  Loader2,
  Mic,
  Paperclip,
  ScanText,
  Square,
  X,
} from 'lucide-react';
import type { AgentAttachment, AgentMode } from '../../services/ai.api';
import { aiApi } from '../../services/ai.api';
import { useToast } from '../../hooks/useToast';
import { fileToAttachment } from './attachments';

const MODES: Array<{ id: AgentMode; ar: string; en: string }> = [
  { id: 'qa', ar: 'مساعد عام', en: 'General' },
  { id: 'analyst', ar: 'محلل الأكاديمية', en: 'Analyst' },
  { id: 'coach', ar: 'مدرّس الحفظ', en: 'Coach' },
  { id: 'tafsir', ar: 'تفسير وهدايات', en: 'Tafsir' },
  { id: 'mutashabihat', ar: 'متشابهات', en: 'Mutashabihat' },
  { id: 'kids', ar: 'معلّم الأطفال', en: 'Kids' },
];

export function Composer({
  text,
  onTextChange,
  attachments,
  onAttachmentsChange,
  onSend,
  onStop,
  running,
  lang,
  mode,
  onModeChange,
  visionEnabled,
  registerRef,
  editing,
  onCancelEdit,
  onNotice,
  readingAttachment = false,
}: {
  text: string;
  onTextChange: (value: string) => void;
  attachments: AgentAttachment[];
  onAttachmentsChange: (value: AgentAttachment[]) => void;
  onSend: (value: string) => void;
  onStop: () => void;
  running: boolean;
  lang: 'ar' | 'en';
  mode: AgentMode;
  onModeChange: (mode: AgentMode) => void;
  visionEnabled: boolean;
  registerRef?: (element: HTMLTextAreaElement | null) => void;
  editing?: boolean;
  onCancelEdit?: () => void;
  onNotice?: (message: string) => void;
  /** True while an attachment is being read, so the send button shows progress instead of a text notice. */
  readingAttachment?: boolean;
}) {
  const isAr = lang === 'ar';
  const { showToast } = useToast();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const [listening, setListening] = useState(false);

  const toggleVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    type RecognitionEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
    type RecognitionCtor = new () => {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      start: () => void;
      stop: () => void;
      onresult: ((event: RecognitionEvent) => void) | null;
      onend: (() => void) | null;
      onerror: (() => void) | null;
    };
    const scope = window as unknown as {
      SpeechRecognition?: RecognitionCtor;
      webkitSpeechRecognition?: RecognitionCtor;
    };
    const Ctor = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
    if (!Ctor) {
      onNotice?.(isAr ? 'المتصفح لا يدعم الإدخال الصوتي' : 'Voice input is not supported here');
      return;
    }
    const recognition = new Ctor();
    recognition.lang = isAr ? 'ar-EG' : 'en-US';
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? '';
      if (transcript) onTextChange(`${text ? `${text} ` : ''}${transcript}`);
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };
  const [dragging, setDragging] = useState(false);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [ocrBusy, setOcrBusy] = useState<string | null>(null);

  useEffect(() => {
    const node = textareaRef.current;
    if (!node) return;
    node.style.height = 'auto';
    node.style.height = `${Math.min(node.scrollHeight, 200)}px`;
  }, [text]);

  const addFiles = async (files: File[]) => {
    if (files.length === 0) return;
    if (attachments.length + files.length > 4) {
      showToast(isAr ? 'الحد الأقصى 4 مرفقات لكل رسالة' : 'Up to 4 attachments per message', 'error');
      return;
    }
    setLoadingFiles(true);
    const added: AgentAttachment[] = [];
    for (const file of files) {
      try {
        added.push(await fileToAttachment(file));
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'تعذّر إرفاق الملف', 'error');
      }
    }
    setLoadingFiles(false);
    if (added.length > 0) onAttachmentsChange([...attachments, ...added]);
  };

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    void addFiles(files);
  };

  const handlePaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(event.clipboardData?.files ?? []);
    if (files.length > 0) {
      event.preventDefault();
      void addFiles(files);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    void addFiles(Array.from(event.dataTransfer.files ?? []));
  };

  const runOcr = async (attachment: AgentAttachment) => {
    if (!attachment.dataUrl) {
      showToast(isAr ? 'لا يوجد محتوى قابل للقراءة لهذا الملف' : 'Nothing to scan in this file', 'error');
      return;
    }
    setOcrBusy(attachment.id);
    try {
      const result = await aiApi.ocr({
        dataUrl: attachment.dataUrl,
        mime: attachment.mime,
        name: attachment.name,
        kind: attachment.kind === 'pdf' ? 'pdf' : 'image',
        lang,
      });
      const block = `\n\n=== نص ${attachment.name} ===\n${result.text}\n`;
      onTextChange(`${text}${block}`);
      showToast(isAr ? 'تم استخراج النص وإضافته للرسالة' : 'Text extracted and added', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذّر تشغيل OCR', 'error');
    } finally {
      setOcrBusy(null);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (running || readingAttachment) return;
    const trimmed = text.trim();
    if (!trimmed && attachments.length === 0) return;
    onSend(trimmed);
  };

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`alwah-composer-glass relative rounded-3xl p-2.5 transition ${
        dragging ? 'border-emerald-500 ring-4 ring-emerald-500/20' : ''
      }`}
    >
      {dragging && (
        <div className="alwah-fade-in pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-3xl bg-emerald-50/90 text-sm font-extrabold text-emerald-700 dark:bg-emerald-950/90 dark:text-emerald-200">
          <Paperclip className="me-2 h-4 w-4" />
          {isAr ? 'أفلت الملفات هنا لإرفاقها' : 'Drop files to attach'}
        </div>
      )}

      {attachments.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2 px-1">
          {attachments.map((attachment) => (
            <div
              key={attachment.id}
              className="alwah-pop group relative flex items-center gap-2 rounded-xl border border-white/60 bg-white/55 p-1.5 pe-2 dark:border-white/10 dark:bg-white/8"
            >
              {attachment.kind === 'image' && attachment.dataUrl ? (
                <img
                  src={attachment.dataUrl}
                  alt={attachment.name}
                  className="h-9 w-9 rounded-lg object-cover"
                />
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                  {attachment.kind === 'pdf' ? <FileText className="h-4 w-4" /> : <ImageIcon className="h-4 w-4" />}
                </span>
              )}
              <span className="max-w-[130px] truncate text-[11px] font-bold text-slate-700 dark:text-slate-200">
                {attachment.name}
              </span>
              <button
                type="button"
                onClick={() => void runOcr(attachment)}
                disabled={ocrBusy === attachment.id || !visionEnabled}
                title={isAr ? 'استخراج النص (OCR)' : 'Extract text (OCR)'}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-emerald-100 hover:text-emerald-700 disabled:opacity-40 dark:hover:bg-emerald-900/50"
              >
                {ocrBusy === attachment.id ? (
                  <Loader2 className="h-3.5 w-3.5 alwah-spin" />
                ) : (
                  <ScanText className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onAttachmentsChange(attachments.filter((item) => item.id !== attachment.id))}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-950/50"
                aria-label="remove attachment"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="alwah-fade-in mb-2 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/80 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 dark:border-amber-500/25 dark:bg-amber-950/30 dark:text-amber-200">
          <span>{isAr ? 'تعديل رسالة سابقة — سيُعاد تشغيل الوكيل بعد الإرسال' : 'Editing a previous message — the agent will re-run'}</span>
          <button type="button" onClick={onCancelEdit} className="rounded-md p-0.5 hover:bg-amber-100 dark:hover:bg-amber-900/40">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="flex items-end gap-2">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={loadingFiles}
          title={isAr ? 'إرفاق صورة أو ملف (OCR)' : 'Attach image or file (OCR)'}
          className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-emerald-400 hover:text-emerald-600 disabled:opacity-50 dark:border-white/10 dark:text-slate-300"
        >
          {loadingFiles ? <Loader2 className="h-4 w-4 alwah-spin" /> : <Paperclip className="h-4 w-4" />}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*,application/pdf,.txt,.md,.csv,.json,.log"
          onChange={handleFileInput}
          className="hidden"
        />

        <button
          type="button"
          onClick={toggleVoice}
          title={isAr ? 'إدخال صوتي' : 'Voice input'}
          className={`mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition ${
            listening
              ? 'border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-300'
              : 'border-slate-200 text-slate-500 hover:border-emerald-400 hover:text-emerald-600 dark:border-white/10 dark:text-slate-300'
          }`}
        >
          <Mic className={`h-4 w-4 ${listening ? 'alwah-glow' : ''}`} />
        </button>

        <textarea
          ref={(element) => {
            textareaRef.current = element;
            registerRef?.(element);
          }}
          value={text}
          onChange={(event) => onTextChange(event.target.value)}
          onPaste={handlePaste}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              submit(event as unknown as FormEvent);
            }
          }}
          rows={1}
          placeholder={
            isAr
              ? 'اسأل عن الأكاديمية، ارفع صورة أو PDF، اطلب خطة حفظ… (Enter للإرسال)'
              : 'Ask about the academy, attach an image or PDF, request a plan… (Enter to send)'
          }
          className="alwah-composer-input max-h-[200px] min-h-[38px] flex-1 resize-none bg-transparent px-1 py-2 text-sm leading-6 text-slate-900 placeholder:text-slate-400 dark:text-white"
        />

        {running ? (
          <button
            type="button"
            onClick={onStop}
            className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-sm transition hover:bg-rose-700"
            title={isAr ? 'إيقاف' : 'Stop'}
          >
            <Square className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            type="submit"
            onClick={submit}
            disabled={(!text.trim() && attachments.length === 0) || loadingFiles || readingAttachment}
            aria-busy={readingAttachment}
            className={`mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-800 text-white shadow-md transition hover:shadow-lg ${readingAttachment ? 'cursor-progress' : 'disabled:opacity-40'}`}
            title={isAr ? 'إرسال' : 'Send'}
            aria-label={readingAttachment ? (isAr ? 'جارٍ قراءة المرفق' : 'Reading the attachment') : isAr ? 'إرسال' : 'Send'}
          >
            {readingAttachment ? <Loader2 className="h-4 w-4 alwah-spin" /> : <ArrowUp className="h-4 w-4" />}
          </button>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/60 px-1 pt-2 dark:border-white/10">
        <div className="flex flex-wrap items-center gap-1">
          {MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onModeChange(item.id)}
              className={`rounded-lg px-2 py-1 text-[10.5px] font-extrabold transition ${
                mode === item.id
                  ? 'bg-emerald-600/90 text-white shadow-sm'
                  : 'text-slate-500 hover:bg-white/70 dark:text-slate-400 dark:hover:bg-white/10'
              }`}
            >
              {isAr ? item.ar : item.en}
            </button>
          ))}
        </div>
        <span className="text-[10px] text-slate-400">
          {isAr ? 'صور · PDF · OCR · Shift+Enter لسطر جديد' : 'Images · PDF · OCR · Shift+Enter for newline'}
        </span>
      </div>
    </div>
  );
}
