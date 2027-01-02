/**
 * Provider base URLs are attacker-controlled input: an admin could point a "provider" at
 * 169.254.169.254 or an internal service and turn the Worker into a proxy. Every outbound
 * provider call goes through `assertSafeProviderUrl`.
 */

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  'instance-data',
  '169.254.169.254',
]);

function isPrivateIpv4(host: string): boolean {
  const parts = host.split('.').map((part) => Number(part));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const a = parts[0] as number;
  const b = parts[1] as number;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  return false;
}

export interface UrlCheckOptions {
  allowPrivate?: boolean;
}

export function assertSafeProviderUrl(rawUrl: string, options: UrlCheckOptions = {}): URL {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new Error('عنوان الخدمة غير صالح');
  }

  if (url.username || url.password) throw new Error('لا يُسمح ببيانات دخول داخل العنوان');

  const host = url.hostname.toLowerCase();
  const isLoopback = host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
  const allowPrivate = options.allowPrivate === true;

  if (url.protocol !== 'https:' && !(allowPrivate && (url.protocol === 'http:' || url.protocol === 'https:'))) {
    throw new Error('يجب أن يبدأ عنوان الخدمة بـ https');
  }
  if (BLOCKED_HOSTNAMES.has(host) && !(allowPrivate && isLoopback)) {
    throw new Error('عنوان الخدمة يشير إلى شبكة داخلية محظورة');
  }
  if (isPrivateIpv4(host) && !(allowPrivate && (host.startsWith('127.') || host === '0.0.0.0'))) {
    throw new Error('عنوان الخدمة يشير إلى شبكة داخلية محظورة');
  }
  if (host.endsWith('.internal') || host.endsWith('.local')) {
    throw new Error('عنوان الخدمة يشير إلى نطاق داخلي محظور');
  }
  return url;
}

export function joinUrl(base: string, path: string): string {
  const trimmedBase = base.replace(/\/+$/, '');
  const trimmedPath = path.replace(/^\/+/, '');
  if (!trimmedPath) return trimmedBase;
  return `${trimmedBase}/${trimmedPath}`;
}
