import { Hono } from 'hono';
import {
  enrollInProgramController,
  listProgramsController,
} from '../controllers/programs.controller';
import { requireAuth } from '../middlewares/auth';
import type { Bindings, Variables } from '../types/env';

export const programsRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

programsRoutes.use('*', requireAuth());
programsRoutes.get('/', listProgramsController);
programsRoutes.post('/:id/enroll', enrollInProgramController);
