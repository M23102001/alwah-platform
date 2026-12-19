import { Hono } from 'hono';
import { aiChatController, aiStatusController } from '../controllers/ai.controller';
import { requireAuth } from '../middlewares/auth';
import type { Bindings, Variables } from '../types/env';

export const aiRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

aiRoutes.use('*', requireAuth());
aiRoutes.get('/status', aiStatusController);
aiRoutes.post('/chat', aiChatController);
