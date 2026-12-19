import {
  deleteBook,
  deleteCertificate,
  getBookPdfStream,
  getMediaObject,
  listBooks,
  listCertificates,
  uploadBook,
  uploadCertificate,
} from '../services/media.service';
import type { AppContext } from '../types/env';
import { AppError, ok } from '../utils/response';
import { bookCategorySchema } from '../validators/admin';
import { idParamSchema } from '../validators/common';

export async function listCertificatesController(c: AppContext) {
  const certificates = await listCertificates(c.env.DB);
  return ok(c, { certificates });
}

export async function uploadCertificateController(c: AppContext) {
  const form = await c.req.formData();
  const studentIdRaw = form.get('student_id');
  const title = form.get('title');
  const file = form.get('file');

  const studentId = Number(studentIdRaw);
  if (!Number.isInteger(studentId) || studentId <= 0 || typeof title !== 'string' || title.trim().length < 2) {
    throw new AppError('بيانات الشهادة غير مكتملة', 400, 'VALIDATION_ERROR');
  }
  if (!file || typeof file === 'string') {
    throw new AppError('ملف الصورة مطلوب', 400, 'FILE_REQUIRED');
  }

  const created = await uploadCertificate(c.env.DB, c.env.R2, {
    student_id: studentId,
    title: title.trim(),
    file,
  });
  return ok(c, created, 201);
}

export async function deleteCertificateController(c: AppContext) {
  const parsed = idParamSchema.safeParse({ id: c.req.param('id') });
  if (!parsed.success) throw new AppError('معرف غير صالح', 400, 'INVALID_ID');
  await deleteCertificate(c.env.DB, c.env.R2, parsed.data.id);
  return ok(c, { deleted: true });
}

export async function listBooksController(c: AppContext) {
  const category = c.req.query('category');
  const books = await listBooks(c.env.DB, category);
  return ok(c, { books });
}

export async function uploadBookController(c: AppContext) {
  const contentType = c.req.header('content-type') || '';

  if (contentType.includes('application/json')) {
    const body = (await c.req.json()) as {
      title?: string;
      category?: string;
      external_url?: string;
    };
    const parsedCategory = bookCategorySchema.safeParse(body.category);
    if (
      typeof body.title !== 'string' ||
      body.title.trim().length < 2 ||
      !parsedCategory.success ||
      typeof body.external_url !== 'string' ||
      !body.external_url.trim()
    ) {
      throw new AppError('بيانات الكتاب والرابط الخارجي مطلوبة', 400, 'VALIDATION_ERROR');
    }

    const created = await uploadBook(c.env.DB, c.env, {
      title: body.title.trim(),
      category: parsedCategory.data,
      external_url: body.external_url.trim(),
    });
    return ok(c, created, 201);
  }

  const form = await c.req.formData();
  const title = form.get('title');
  const categoryRaw = form.get('category');
  const file = form.get('file');
  const externalUrlRaw = form.get('external_url');

  const parsedCategory = bookCategorySchema.safeParse(categoryRaw);
  if (typeof title !== 'string' || title.trim().length < 2 || !parsedCategory.success) {
    throw new AppError('بيانات الكتاب غير صالحة', 400, 'VALIDATION_ERROR');
  }

  const externalUrl =
    typeof externalUrlRaw === 'string' && externalUrlRaw.trim().length > 0
      ? externalUrlRaw.trim()
      : undefined;

  if (!externalUrl && (!file || typeof file === 'string')) {
    throw new AppError('ملف PDF أو رابط خارجي مطلوب', 400, 'FILE_REQUIRED');
  }

  const created = await uploadBook(c.env.DB, c.env, {
    title: title.trim(),
    category: parsedCategory.data,
    file: file && typeof file !== 'string' ? file : undefined,
    external_url: externalUrl,
  });
  return ok(c, created, 201);
}

export async function deleteBookController(c: AppContext) {
  const parsed = idParamSchema.safeParse({ id: c.req.param('id') });
  if (!parsed.success) throw new AppError('معرف غير صالح', 400, 'INVALID_ID');
  await deleteBook(c.env.DB, c.env.R2, parsed.data.id);
  return ok(c, { deleted: true });
}

export async function streamBookPdfController(c: AppContext) {
  const parsed = idParamSchema.safeParse({ id: c.req.param('id') });
  if (!parsed.success) throw new AppError('معرف غير صالح', 400, 'INVALID_ID');

  const pdf = await getBookPdfStream(c.env.DB, c.env.R2, parsed.data.id);
  const headers = new Headers();
  headers.set('Content-Type', pdf.contentType);
  headers.set('Content-Disposition', 'inline');
  headers.set('Cache-Control', 'private, max-age=1800');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(pdf.body, { headers });
}

export async function serveR2ObjectController(c: AppContext) {
  const key = c.req.param('key');
  if (!key || (!key.startsWith('certificates/') && !key.startsWith('books/'))) {
    throw new AppError('مسار الملف غير صالح', 400, 'INVALID_KEY');
  }

  const obj = await getMediaObject(c.env.DB, c.env.R2, key);
  const headers = new Headers();
  headers.set('Content-Type', obj.contentType);
  headers.set('Cache-Control', 'private, max-age=3600');
  headers.set('X-Content-Type-Options', 'nosniff');

  return new Response(obj.body, { headers });
}
