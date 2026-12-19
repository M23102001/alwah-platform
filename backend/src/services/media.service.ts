import type { Bindings } from '../types/env';
import { AppError } from '../utils/response';

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB (R2)
const MAX_PDF_BYTES = 50 * 1024 * 1024; // 50 MB (External / R2)
const MAX_D1_FALLBACK_BYTES = 1.5 * 1024 * 1024; // 1.5 MB when R2 is not enabled

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToUint8Array(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function storeMediaObject(
  db: D1Database,
  r2: R2Bucket | undefined,
  key: string,
  file: File
) {
  const buffer = await file.arrayBuffer();
  if (r2) {
    await r2.put(key, buffer, { httpMetadata: { contentType: file.type } });
    return;
  }

  if (file.size > MAX_D1_FALLBACK_BYTES) {
    throw new AppError(
      'خدمة R2 غير مفعّلة بعد؛ الحد الأقصى حالياً 1.5 ميجابايت (فعّل R2 من لوحة تحكم Cloudflare لرفع حتى 20 ميجابايت)',
      400,
      'FILE_TOO_LARGE_FOR_D1'
    );
  }

  const base64 = arrayBufferToBase64(buffer);
  await db
    .prepare('INSERT OR REPLACE INTO media_blobs (key, content_type, data_base64) VALUES (?, ?, ?)')
    .bind(key, file.type, base64)
    .run();
}

async function removeMediaObject(db: D1Database, r2: R2Bucket | undefined, key: string) {
  if (key.startsWith('http://') || key.startsWith('https://')) {
    return;
  }
  if (r2) {
    await r2.delete(key);
  }
  await db.prepare('DELETE FROM media_blobs WHERE key = ?').bind(key).run();
}

export async function getMediaObject(
  db: D1Database,
  r2: R2Bucket | undefined,
  key: string
): Promise<{ body: BodyInit; contentType: string }> {
  if (r2) {
    const obj = await r2.get(key);
    if (obj) {
      return {
        body: obj.body,
        contentType: obj.httpMetadata?.contentType ?? 'application/octet-stream',
      };
    }
  }

  const row = await db
    .prepare('SELECT content_type, data_base64 FROM media_blobs WHERE key = ?')
    .bind(key)
    .first<{ content_type: string; data_base64: string }>();
  if (!row) {
    throw new AppError('الملف غير موجود', 404, 'FILE_NOT_FOUND');
  }

  return {
    body: base64ToUint8Array(row.data_base64),
    contentType: row.content_type,
  };
}

export async function listCertificates(db: D1Database) {
  const res = await db
    .prepare(
      `SELECT c.id, c.student_id, u.name AS student_name, s.student_code,
              c.title, c.image_r2_key, c.issued_at
       FROM certificates c
       JOIN students s ON s.id = c.student_id
       JOIN users u ON u.id = s.user_id
       ORDER BY c.issued_at DESC`
    )
    .all();
  return res.results;
}

export async function uploadCertificate(
  db: D1Database,
  r2: R2Bucket | undefined,
  params: { student_id: number; title: string; file: File }
) {
  if (!ALLOWED_IMAGE_TYPES.has(params.file.type)) {
    throw new AppError(
      'يُسمح برفع صور الشهادات بصيغة PNG أو JPG أو WebP فقط',
      400,
      'INVALID_FILE_TYPE'
    );
  }
  if (params.file.size > MAX_IMAGE_BYTES) {
    throw new AppError('حجم الصورة يجب أن لا يتجاوز 5 ميجابايت', 400, 'FILE_TOO_LARGE');
  }

  const student = await db
    .prepare('SELECT id FROM students WHERE id = ?')
    .bind(params.student_id)
    .first<{ id: number }>();
  if (!student) {
    throw new AppError('الطالب غير موجود', 404, 'STUDENT_NOT_FOUND');
  }

  const ext = params.file.type === 'image/png' ? 'png' : params.file.type === 'image/webp' ? 'webp' : 'jpg';
  const key = `certificates/${params.student_id}-${crypto.randomUUID()}.${ext}`;

  await storeMediaObject(db, r2, key, params.file);

  const res = await db
    .prepare('INSERT INTO certificates (student_id, title, image_r2_key) VALUES (?, ?, ?)')
    .bind(params.student_id, params.title, key)
    .run();

  return { id: res.meta.last_row_id, image_r2_key: key };
}

export async function deleteCertificate(db: D1Database, r2: R2Bucket | undefined, id: number) {
  const row = await db
    .prepare('SELECT id, image_r2_key FROM certificates WHERE id = ?')
    .bind(id)
    .first<{ id: number; image_r2_key: string }>();
  if (!row) {
    throw new AppError('الشهادة غير موجودة', 404, 'NOT_FOUND');
  }

  await removeMediaObject(db, r2, row.image_r2_key);
  await db.prepare('DELETE FROM certificates WHERE id = ?').bind(id).run();
}

export async function listBooks(db: D1Database, category?: string) {
  if (category && category !== 'الكل') {
    const res = await db
      .prepare('SELECT id, title, category, pdf_r2_key, external_url, uploaded_at FROM books WHERE category = ? ORDER BY uploaded_at DESC')
      .bind(category)
      .all();
    return res.results;
  }
  const res = await db
    .prepare('SELECT id, title, category, pdf_r2_key, external_url, uploaded_at FROM books ORDER BY uploaded_at DESC')
    .all();
  return res.results;
}

async function uploadToCloudinary(file: File, cloudName: string, uploadPreset: string): Promise<string> {
  const form = new FormData();
  form.append('file', file, file.name || 'book.pdf');
  form.append('upload_preset', uploadPreset);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/raw/upload`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) {
    throw new AppError('فشل رفع الملف إلى Cloudinary', 502, 'EXTERNAL_STORAGE_ERROR');
  }
  const json = (await res.json()) as { secure_url?: string };
  if (!json.secure_url) {
    throw new AppError('لم يُرجع Cloudinary رابطاً صالحاً', 502, 'EXTERNAL_STORAGE_ERROR');
  }
  return json.secure_url;
}

export async function uploadBook(
  db: D1Database,
  env: Bindings,
  params: { title: string; category: string; file?: File; external_url?: string }
) {
  if (params.external_url) {
    const cleanUrl = params.external_url.trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      throw new AppError('الرابط الخارجي يجب أن يبدأ بـ http:// أو https://', 400, 'INVALID_URL');
    }
    const res = await db
      .prepare('INSERT INTO books (title, category, pdf_r2_key, external_url) VALUES (?, ?, ?, ?)')
      .bind(params.title, params.category, cleanUrl, cleanUrl)
      .run();
    return { id: res.meta.last_row_id, pdf_r2_key: cleanUrl, external_url: cleanUrl };
  }

  if (!params.file) {
    throw new AppError('ملف PDF أو رابط خارجي مطلوب', 400, 'FILE_REQUIRED');
  }
  if (params.file.type !== 'application/pdf') {
    throw new AppError('يُسمح برفع ملفات PDF فقط للمكتبة', 400, 'INVALID_FILE_TYPE');
  }
  if (params.file.size > MAX_PDF_BYTES) {
    throw new AppError('حجم ملف PDF يجب أن لا يتجاوز 50 ميجابايت', 400, 'FILE_TOO_LARGE');
  }

  let storedKey = `books/${crypto.randomUUID()}.pdf`;
  let externalUrl: string | null = null;

  if (env.R2) {
    await storeMediaObject(db, env.R2, storedKey, params.file);
  } else if (env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_UPLOAD_PRESET) {
    externalUrl = await uploadToCloudinary(
      params.file,
      env.CLOUDINARY_CLOUD_NAME,
      env.CLOUDINARY_UPLOAD_PRESET
    );
    storedKey = externalUrl;
  } else if (params.file.size <= MAX_D1_FALLBACK_BYTES) {
    await storeMediaObject(db, undefined, storedKey, params.file);
  } else {
    throw new AppError(
      'حجم الملف أكبر من 1.5 ميجابايت؛ يرجى تفعيل Cloudflare R2 أو إضافة رابط خارجي مباشر للكتاب',
      400,
      'FILE_TOO_LARGE_FOR_D1'
    );
  }

  const res = await db
    .prepare('INSERT INTO books (title, category, pdf_r2_key, external_url) VALUES (?, ?, ?, ?)')
    .bind(params.title, params.category, storedKey, externalUrl)
    .run();

  return { id: res.meta.last_row_id, pdf_r2_key: storedKey, external_url: externalUrl };
}

export async function deleteBook(db: D1Database, r2: R2Bucket | undefined, id: number) {
  const row = await db
    .prepare('SELECT id, pdf_r2_key FROM books WHERE id = ?')
    .bind(id)
    .first<{ id: number; pdf_r2_key: string }>();
  if (!row) {
    throw new AppError('الكتاب غير موجود', 404, 'NOT_FOUND');
  }

  await removeMediaObject(db, r2, row.pdf_r2_key);
  await db.prepare('DELETE FROM books WHERE id = ?').bind(id).run();
}

export async function getBookPdfStream(
  db: D1Database,
  r2: R2Bucket | undefined,
  id: number
): Promise<{ body: BodyInit; contentType: string; filename: string }> {
  const row = await db
    .prepare('SELECT id, title, pdf_r2_key, external_url FROM books WHERE id = ?')
    .bind(id)
    .first<{ id: number; title: string; pdf_r2_key: string; external_url: string | null }>();
  if (!row) {
    throw new AppError('الكتاب غير موجود', 404, 'NOT_FOUND');
  }

  const keyOrUrl = row.external_url || row.pdf_r2_key;
  if (keyOrUrl.startsWith('http://') || keyOrUrl.startsWith('https://')) {
    throw new AppError(
      'هذا الكتاب مخزن كرابط خارجي ولا يُبث عبر الخادم',
      422,
      'EXTERNAL_URL_BOOK'
    );
  }

  const obj = await getMediaObject(db, r2, keyOrUrl);
  return { body: obj.body, contentType: obj.contentType, filename: `${row.title}.pdf` };
}
