import { Hono } from 'hono';
import { getMushafPageController, getSurahController, listSurahsController } from '../controllers/quran.controller';
import type { Bindings, Variables } from '../types/env';

export const quranRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

// Public Quran metadata & pages so guests in live sessions can follow the Mushaf
quranRoutes.get('/surahs', listSurahsController);
quranRoutes.get('/surahs/:number', getSurahController);
quranRoutes.get('/pages/:page', getMushafPageController);
