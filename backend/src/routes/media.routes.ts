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
import { optionalAuth, requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/rbac';
import type { Bindings, Variables } from '../types/env';

export const mediaRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Certificates Wall
mediaRoutes.get('/certificates', requireAuth(), listCertificatesController);
mediaRoutes.post('/certificates', requireAuth(), requireRole('admin'), uploadCertificateController);
mediaRoutes.delete('/certificates/:id', requireAuth(), requireRole('admin'), deleteCertificateController);

// Books Library (accessible inside live sessions too)
mediaRoutes.get('/books', optionalAuth(), listBooksController);
mediaRoutes.get('/books/:id/pdf', optionalAuth(), streamBookPdfController);
mediaRoutes.post('/books', requireAuth(), requireRole('admin'), uploadBookController);
mediaRoutes.delete('/books/:id', requireAuth(), requireRole('admin'), deleteBookController);

// Authenticated R2 file streaming (certificates/.. or books/..)
mediaRoutes.get('/file/:key{.+}', requireAuth(), serveR2ObjectController);
