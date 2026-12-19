import { Hono } from 'hono';
import {
  deleteBookController,
  deleteCertificateController,
  listBooksController,
  listCertificatesController,
  serveR2ObjectController,
  streamBookPdfController,
  uploadBookController,
  uploadCertificateController,
} from '../controllers/media.controller';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/rbac';
import type { Bindings, Variables } from '../types/env';

export const mediaRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

mediaRoutes.use('*', requireAuth());

// Certificates Wall
mediaRoutes.get('/certificates', listCertificatesController);
mediaRoutes.post('/certificates', requireRole('admin'), uploadCertificateController);
mediaRoutes.delete('/certificates/:id', requireRole('admin'), deleteCertificateController);

// Books Library
mediaRoutes.get('/books', listBooksController);
mediaRoutes.get('/books/:id/pdf', streamBookPdfController);
mediaRoutes.post('/books', requireRole('admin'), uploadBookController);
mediaRoutes.delete('/books/:id', requireRole('admin'), deleteBookController);

// Authenticated R2 file streaming (certificates/.. or books/..)
mediaRoutes.get('/file/:key{.+}', serveR2ObjectController);
