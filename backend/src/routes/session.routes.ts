import { Hono } from 'hono';
import {
  createSessionController,
  getSessionController,
  listSessionsController,
  toggleSessionController,
} from '../controllers/session.controller';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/rbac';
import type { Bindings, Variables } from '../types/env';

export const sessionRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

sessionRoutes.use('*', requireAuth());

sessionRoutes.get('/', listSessionsController);
sessionRoutes.get('/:slug', getSessionController);
sessionRoutes.post('/', requireRole('teacher', 'admin'), createSessionController);
sessionRoutes.patch('/:id/toggle', requireRole('teacher', 'admin'), toggleSessionController);
