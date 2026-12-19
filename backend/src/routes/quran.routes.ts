import { Hono } from 'hono';
import { getSurahController, listSurahsController } from '../controllers/quran.controller';
import { requireAuth } from '../middlewares/auth';
import type { Bindings, Variables } from '../types/env';

export const quranRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Public metadata list so student registration can select current Surah
quranRoutes.get('/surahs', listSurahsController);
quranRoutes.get('/surahs/:number', requireAuth(), getSurahController);
