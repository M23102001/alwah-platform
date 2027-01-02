import * as pdfjsLib from 'pdfjs-dist';
import type { AgentAttachment } from './ai.api';

type Lang = 'ar' | 'en';

interface TesseractWorker {
  recognize: (image: string) => Promise<{ data: { text: string } }>;
  terminate: () => Promise<void>;
}

interface TesseractGlobal {
  createWorker: (
    langs: string,
    oem?: number,
    options?: { logger?: (message: { status: string; progress: number }) => void }
  ) => Promise<TesseractWorker>;
}

declare global {
  interface Window {
    Tesseract?: TesseractGlobal;
  }
}

const TESSERACT_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

const loadedScripts = new Map<string, Promise<void>>();

function loadScript(src: string): Promise<void> {
  const existing = loadedScripts.get(src);
  if (existing) return existing;
  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`تعذّر تحميل ${src}`));
    document.head.appendChild(script);
  });
  loadedScripts.set(src, promise);
  return promise;
}

const workers = new Map<Lang, Promise<TesseractWorker>>();

// Arabic and Latin models compete when combined, so pick one per UI language.
function getTesseractWorker(lang: Lang): Promise<TesseractWorker> {
  const cached = workers.get(lang);
  if (cached) return cached;
  const promise = (async () => {
    await loadScript(TESSERACT_CDN);
    const tesseract = window.Tesseract;
    if (!tesseract) throw new Error('تعذّر تحميل محرك OCR');
    return tesseract.createWorker(lang === 'ar' ? 'ara' : 'eng', 1);
  })();
  workers.set(lang, promise);
  promise.catch(() => workers.delete(lang));
  return promise;
}

async function ocrImage(dataUrl: string, lang: Lang): Promise<string> {
  const worker = await getTesseractWorker(lang);
  const { data } = await worker.recognize(dataUrl);
  return (data.text ?? '').replace(/[ \t]+\n/g, '\n').trim();
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

const ARABIC_RUN = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;

/** Chrome/Word PDFs store Arabic glyphs in visual order, so reverse them back. */
function normalizePdfText(text: string): string {
  const normalized = text.normalize('NFKC');
  const logical = (normalized.match(/(^|\s)ال/g) ?? []).length;
  const visual = (normalized.match(/لا(\s|$)/g) ?? []).length;
  if (visual < 3 || visual <= logical * 2) return normalized;

  // Reverse before NFKC so Arabic ligatures stay single glyphs and land in logical order.
  return text
    .split('\n')
    .map((line) => {
      const runs: string[] = [];
      for (const char of line) {
        const isArabic = ARABIC_RUN.test(char);
        const last = runs[runs.length - 1];
        if (last && ARABIC_RUN.test(last.charAt(0)) === isArabic) runs[runs.length - 1] = last + char;
        else runs.push(char);
      }
      return runs
        .reverse()
        .map((run) => (ARABIC_RUN.test(run.charAt(0)) ? [...run].reverse().join('') : run))
        .join('');
    })
    .join('\n')
    .normalize('NFKC')
    .replace(/\s+:/g, ':')
    .replace(/:\s*/g, ': ');
}

async function extractPdf(dataUrl: string, lang: Lang): Promise<string> {
  const doc = await pdfjsLib.getDocument({ data: dataUrlToBytes(dataUrl) }).promise;
  const pages: string[] = [];
  const scanned: number[] = [];

  for (let index = 1; index <= Math.min(doc.numPages, 12); index += 1) {
    const page = await doc.getPage(index);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ('str' in item ? item.str + ('hasEOL' in item && item.hasEOL ? '\n' : '') : ''))
      .join('')
      .replace(/[ \t]+/g, ' ')
      .replace(/ ?\n ?/g, '\n')
      .trim();
    if (text.length > 30) pages.push(text);
    else scanned.push(index);
  }

  if (pages.length === 0 && scanned.length > 0) {
    const worker = await getTesseractWorker(lang);
    for (const pageNumber of scanned.slice(0, 3)) {
      const page = await doc.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const context = canvas.getContext('2d');
      if (!context) continue;
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      const { data } = await worker.recognize(canvas.toDataURL('image/png'));
      const text = (data.text ?? '').trim();
      if (text) pages.push(text);
    }
  }

  return normalizePdfText(pages.join('\n\n').trim());
}

export async function extractTextLocally(attachment: AgentAttachment, lang: Lang): Promise<string> {
  if (attachment.text && attachment.text.trim().length > 0) return attachment.text;
  if (attachment.kind === 'text') return attachment.text ?? '';
  if (!attachment.dataUrl) return '';

  const text =
    attachment.kind === 'pdf' ? await extractPdf(attachment.dataUrl, lang) : await ocrImage(attachment.dataUrl, lang);
  return text.slice(0, 20_000);
}

export async function extractAttachmentsLocally(
  attachments: AgentAttachment[],
  lang: Lang
): Promise<{ attachments: AgentAttachment[]; extracted: number }> {
  let extracted = 0;
  const result: AgentAttachment[] = [];
  for (const attachment of attachments) {
    if (attachment.text && attachment.text.trim().length > 0) {
      result.push(attachment);
      continue;
    }
    try {
      const text = await extractTextLocally(attachment, lang);
      if (text) {
        extracted += 1;
        result.push({ ...attachment, text });
      } else {
        result.push(attachment);
      }
    } catch (error) {
      console.warn('[ocr] local extraction failed', attachment.name, error);
      result.push(attachment);
    }
  }
  return { attachments: result, extracted };
}
