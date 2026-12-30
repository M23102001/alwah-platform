import type { AgentAttachment } from '../../services/ai.api';

const MAX_IMAGE_EDGE = 1600;
const MAX_FILE_BYTES = 6 * 1024 * 1024;
const TEXT_EXTENSIONS = ['txt', 'md', 'csv', 'json', 'log', 'srt', 'yaml', 'yml'];

export function newAttachmentId(): string {
  return `att-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function isImageFile(file: File): boolean {
  return file.type.startsWith('image/');
}

export function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
}

export function isTextFile(file: File): boolean {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return file.type.startsWith('text/') || TEXT_EXTENSIONS.includes(ext);
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('تعذّر قراءة الملف'));
    reader.readAsDataURL(file);
  });
}

async function downscaleImage(file: File): Promise<string> {
  const dataUrl = await readAsDataUrl(file);
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('صورة غير صالحة'));
    img.src = dataUrl;
  }).catch(() => null);
  if (!image) return dataUrl;

  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(image.width, image.height));
  if (scale === 1 && dataUrl.length < 900_000) return dataUrl;

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export async function fileToAttachment(file: File): Promise<AgentAttachment> {
  const base = { id: newAttachmentId(), name: file.name, size: file.size, mime: file.type || 'application/octet-stream' };

  if (file.size > MAX_FILE_BYTES * 2) {
    throw new Error('حجم الملف كبير جداً (الحد الأقصى 12 ميجابايت)');
  }

  if (isImageFile(file)) {
    return { ...base, kind: 'image', dataUrl: await downscaleImage(file) };
  }
  if (isPdfFile(file)) {
    if (file.size > MAX_FILE_BYTES) throw new Error('حجم ملف PDF كبير جداً (الحد الأقصى 6 ميجابايت)');
    return { ...base, kind: 'pdf', mime: 'application/pdf', dataUrl: await readAsDataUrl(file) };
  }
  if (isTextFile(file)) {
    const text = await file.text();
    return { ...base, kind: 'text', text: text.slice(0, 120_000) };
  }
  throw new Error('نوع الملف غير مدعوم — المدعوم: صور، PDF، TXT/CSV/MD/JSON');
}

/** Strips heavy payloads before persisting a conversation in localStorage. */
export function slimAttachment(attachment: AgentAttachment): AgentAttachment {
  return {
    id: attachment.id,
    name: attachment.name,
    mime: attachment.mime,
    kind: attachment.kind,
    size: attachment.size,
  };
}
