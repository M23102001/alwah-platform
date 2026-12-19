import { Hono } from 'hono';
import { getGradingSettingsController } from '../controllers/admin.controller';
import {
  createRecitationController,
  generateExamController,
  getDailyAttendanceController,
  getStudentDueController,
  getStudentRecitationsForTeacherController,
  listTeacherClassesController,
  listTeacherStudentsController,
  saveRecitationSlotController,
  submitExamController,
  updateStudentByTeacherController,
} from '../controllers/teacher.controller';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/rbac';
import type { Bindings, Variables } from '../types/env';

export const teacherRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

teacherRoutes.use('*', requireAuth(), requireRole('teacher', 'admin'));

teacherRoutes.get('/classes', listTeacherClassesController);
teacherRoutes.get('/grading-settings', getGradingSettingsController);
teacherRoutes.get('/students', listTeacherStudentsController);
teacherRoutes.patch('/students/:id', updateStudentByTeacherController);
teacherRoutes.get('/attendance', getDailyAttendanceController);
teacherRoutes.get('/students/:id/recitations', getStudentRecitationsForTeacherController);
teacherRoutes.get('/students/:id/due', getStudentDueController);
teacherRoutes.post('/recitations', createRecitationController);
teacherRoutes.post('/recitations/slot', saveRecitationSlotController);
teacherRoutes.post('/exams/generate', generateExamController);
teacherRoutes.post('/exams/submit', submitExamController);
