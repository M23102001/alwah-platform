import { Hono } from 'hono';
import { securityHeaders, strictCors } from './middlewares/security';
import { adminRoutes } from './routes/admin.routes';
import { aiRoutes } from './routes/ai.routes';
import { authRoutes } from './routes/auth.routes';
import { competitionRoutes } from './routes/competitions.routes';
import { mediaRoutes } from './routes/media.routes';
import { quranRoutes } from './routes/quran.routes';
import { sessionRoutes } from './routes/session.routes';
import { studentRoutes } from './routes/student.routes';
import { teacherRoutes } from './routes/teacher.routes';
import type { Bindings, Variables } from './types/env';
import { AppError, fail, ok } from './utils/response';

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();

app.use('*', securityHeaders());
app.use('/api/*', strictCors());

app.get('/api/health', (c) => ok(c, { status: 'healthy', service: 'alwah' }));

app.route('/api/auth', authRoutes);
app.route('/api/ai', aiRoutes);
app.route('/api/competitions', competitionRoutes);
app.route('/api/admin', adminRoutes);
app.route('/api/teacher', teacherRoutes);
app.route('/api/student', studentRoutes);
app.route('/api/quran', quranRoutes);
app.route('/api/sessions', sessionRoutes);
app.route('/api/media', mediaRoutes);

app.notFound((c) => fail(c, 'المسار المطلوب غير موجود', 404, 'NOT_FOUND'));

app.onError((err, c) => {
  if (err instanceof AppError) {
    return fail(c, err.message, err.statusCode, err.code, err.details);
  }
  console.error('Unhandled API error:', err);
  return fail(c, 'حدث خطأ غير متوقع في الخادم', 500, 'INTERNAL_ERROR');
});

export default app;
