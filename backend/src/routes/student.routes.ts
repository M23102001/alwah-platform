import { Hono } from 'hono';
import {
  generatePlacementExamController,
  studentOverviewController,
  studentRecitationsController,
  submitPlacementExamController,
} from '../controllers/student.controller';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/rbac';
import type { Bindings, Variables } from '../types/env';

export const studentRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

studentRoutes.use('*', requireAuth(), requireRole('student'));

studentRoutes.get('/overview', studentOverviewController);
studentRoutes.get('/recitations', studentRecitationsController);
studentRoutes.post('/placement-exam/generate', generatePlacementExamController);
studentRoutes.post('/placement-exam/submit', submitPlacementExamController);
