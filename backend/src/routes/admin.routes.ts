import { Hono } from 'hono';
import {
  adminKpisController,
  adminFinanceReportController,
  adminStudentReportController,
  adminTeacherReportController,
  bulkStudentsController,
  createClassController,
  createFinanceController,
  createSalaryController,
  createUserController,
  deleteClassController,
  deleteFinanceController,
  deleteUserController,
  getGradingSettingsController,
  listClassesController,
  listFinancesController,
  listNotificationsController,
  listPasswordResetsController,
  listSalariesController,
  listTeacherAttendanceController,
  listUsersController,
  markNotificationsReadController,
  updateClassController,
  updateGradingSettingsController,
  updateSalaryController,
  updateUserController,
  upsertTeacherAttendanceController,
} from '../controllers/admin.controller';
import {
  createProgramController,
  deleteProgramController,
  listProgramEnrollmentsController,
  updateEnrollmentStatusController,
  updateProgramController,
} from '../controllers/programs.controller';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/rbac';
import type { Bindings, Variables } from '../types/env';

export const adminRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

adminRoutes.use('*', requireAuth(), requireRole('admin'));

adminRoutes.get('/kpis', adminKpisController);
adminRoutes.get('/reports/students', adminStudentReportController);
adminRoutes.get('/reports/teachers', adminTeacherReportController);
adminRoutes.get('/reports/finances', adminFinanceReportController);

// Scientific Programs & Ijazat
adminRoutes.post('/programs', createProgramController);
adminRoutes.patch('/programs/:id', updateProgramController);
adminRoutes.delete('/programs/:id', deleteProgramController);
adminRoutes.get('/program-enrollments', listProgramEnrollmentsController);
adminRoutes.patch('/program-enrollments/:id', updateEnrollmentStatusController);

// Users & Students
adminRoutes.get('/users', listUsersController);
adminRoutes.post('/users', createUserController);
adminRoutes.post('/users/bulk-students', bulkStudentsController);
adminRoutes.patch('/users/:id', updateUserController);
adminRoutes.delete('/users/:id', deleteUserController);

// Classes
adminRoutes.get('/classes', listClassesController);
adminRoutes.post('/classes', createClassController);
adminRoutes.patch('/classes/:id', updateClassController);
adminRoutes.delete('/classes/:id', deleteClassController);

// Finances
adminRoutes.get('/finances', listFinancesController);
adminRoutes.post('/finances', createFinanceController);
adminRoutes.delete('/finances/:id', deleteFinanceController);

// Staff Salaries
adminRoutes.get('/salaries', listSalariesController);
adminRoutes.post('/salaries', createSalaryController);
adminRoutes.patch('/salaries/:id', updateSalaryController);

// Grading Settings
adminRoutes.get('/grading-settings', getGradingSettingsController);
adminRoutes.put('/grading-settings', updateGradingSettingsController);

// Password Resets & Teacher Attendance
adminRoutes.get('/password-resets', listPasswordResetsController);
adminRoutes.get('/teacher-attendance', listTeacherAttendanceController);
adminRoutes.post('/teacher-attendance', upsertTeacherAttendanceController);
adminRoutes.get('/notifications', listNotificationsController);
adminRoutes.post('/notifications/read', markNotificationsReadController);
