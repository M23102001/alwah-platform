/**
 * Provider secrets are encrypted with AES-GCM before they reach D1.
 * The key never leaves the Worker: `AI_SECRET_KEY` (64 hex chars) is the only supported source
 * in production; falling back to `JWT_SECRET` keeps local development usable and is reported to
 * the admin UI as a weak key source.
 */

const IV_BYTES = 12;
const KEY_INFO = 'alwah-ai-provider-secret';

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i += 1) bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

export interface SecretKeySource {
  key: CryptoKey;
  version: string;
  weak: boolean;
}

async function importAesKey(raw: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

async function sha256(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return new Uint8Array(digest);
}

export async function resolveSecretKey(env: { AI_SECRET_KEY?: string; JWT_SECRET?: string }): Promise<SecretKeySource> {
  const hex = (env.AI_SECRET_KEY ?? '').trim();
  if (/^[0-9a-fA-F]{64}$/.test(hex)) {
    return { key: await importAesKey(hexToBytes(hex)), version: 'v1', weak: false };
  }
  const fallback = (env.AI_SECRET_KEY || env.JWT_SECRET || '').trim();
  if (!fallback) throw new Error('AI_SECRET_KEY is not configured');
  return { key: await importAesKey(await sha256(`${KEY_INFO}:${fallback}`)), version: 'derived', weak: true };
}

export interface EncryptedSecret {
  ciphertext: string;
  iv: string;
  keyVersion: string;
  fingerprint: string;
}

export async function encryptSecret(plain: string, source: SecretKeySource): Promise<EncryptedSecret> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const data = new TextEncoder().encode(plain);
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, source.key, data);
  const fingerprint = toBase64((await sha256(plain)).slice(0, 6));
  return {
    ciphertext: toBase64(new Uint8Array(encrypted)),
    iv: toBase64(iv),
    keyVersion: source.version,
    fingerprint,
  };
}

export async function decryptSecret(payload: { ciphertext: string; iv: string }, source: SecretKeySource): Promise<string> {
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(payload.iv) },
    source.key,
    fromBase64(payload.ciphertext)
  );
  return new TextDecoder().decode(decrypted);
}

/** Only the last four characters are ever shown, and only to an authenticated admin. */
export function maskKey(plain: string | null | undefined): string {
  if (!plain) return '';
  const tail = plain.slice(-4);
  return `${'•'.repeat(Math.min(12, Math.max(4, plain.length - 4)))}${tail}`;
}
