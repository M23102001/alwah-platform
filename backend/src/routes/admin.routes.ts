import { Hono } from 'hono';
import {
  adminKpisController,
  adminStudentReportController,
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
  listSalariesController,
  listUsersController,
  updateClassController,
  updateGradingSettingsController,
  updateSalaryController,
  updateUserController,
} from '../controllers/admin.controller';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/rbac';
import type { Bindings, Variables } from '../types/env';

export const adminRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

adminRoutes.use('*', requireAuth(), requireRole('admin'));

adminRoutes.get('/kpis', adminKpisController);
adminRoutes.get('/reports/students', adminStudentReportController);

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
