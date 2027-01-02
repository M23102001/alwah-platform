import { Hono } from 'hono';
import { securityHeaders, strictCors } from './middlewares/security';
import { adminRoutes } from './routes/admin.routes';
import { aiAdminRoutes } from './routes/ai-admin.routes';
import { aiPlatformRoutes } from './routes/ai-platform.routes';
import { aiRoutes } from './routes/ai.routes';
import { authRoutes } from './routes/auth.routes';
import { competitionRoutes } from './routes/competitions.routes';
import { mediaRoutes } from './routes/media.routes';
import { moqRoutes } from './routes/moq.routes';
import { parentRoutes } from './routes/parent.routes';
import { portalRoutes } from './routes/portal.routes';
import { programsRoutes } from './routes/programs.routes';
import { quranRoutes } from './routes/quran.routes';
import { sessionRoutes } from './routes/session.routes';
import { studentRoutes } from './routes/student.routes';
import { teacherRoutes } from './routes/teacher.routes';
import { treasuryRoutes } from './routes/treasury.routes';
import type { Bindings, Variables } from './types/env';
import { AppError, fail, ok } from './utils/response';
export { RoomHub } from './roomHub';

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

app.use('*', securityHeaders());
app.use('/api/*', strictCors());

app.get('/api/health', (c) =>
  ok(c, {
    status: 'healthy',
    service: 'alwah',
    sfu_enabled: Boolean(c.env.CF_CALLS_APP_ID && c.env.CF_CALLS_APP_SECRET),
    turn_enabled: Boolean(c.env.TURN_KEY_ID && c.env.TURN_KEY_API_TOKEN),
    ws_enabled: Boolean(c.env.ROOM_HUB),
    ai_enabled: Boolean(c.env.GEMINI_API_KEY || c.env.AI),
    moq_enabled: Boolean(c.env.MOQ_RELAY_URL),
  })
);

app.route('/api/auth', authRoutes);
app.route('/api/ai', aiRoutes);
app.route('/api/ai-admin', aiAdminRoutes);
app.route('/api/ai', aiPlatformRoutes);
app.route('/api/parent', parentRoutes);
app.route('/api/competitions', competitionRoutes);
app.route('/api/admin', adminRoutes);
app.route('/api/teacher', teacherRoutes);
app.route('/api/student', studentRoutes);
app.route('/api/quran', quranRoutes);
app.route('/api/sessions', sessionRoutes);
app.route('/api/media', mediaRoutes);
app.route('/api/moq', moqRoutes);
app.route('/api/programs', programsRoutes);
app.route('/api/treasury', treasuryRoutes);
app.route('/api/portal', portalRoutes);

app.notFound((c) => fail(c, 'المسار المطلوب غير موجود', 404, 'NOT_FOUND'));

app.onError((err, c) => {
  if (err instanceof AppError) {
    return fail(c, err.message, err.statusCode, err.code, err.details);
  }
  console.error('Unhandled API error:', err);
  return fail(c, 'حدث خطأ غير متوقع في الخادم', 500, 'INTERNAL_ERROR');
});

export default app;
