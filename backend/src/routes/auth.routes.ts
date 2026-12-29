import { Hono } from 'hono';
import {
  authProvidersController,
  forgotPasswordController,
  googleAuthController,
  loginController,
  logoutController,
  meController,
  registerController,
  resetPasswordController,
} from '../controllers/auth.controller';
import { loginRateLimit } from '../middlewares/rateLimit';
import type { Bindings, Variables } from '../types/env';

export const authRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

authRoutes.get('/providers', authProvidersController);
authRoutes.post('/login', loginRateLimit(), loginController);
authRoutes.post('/register', loginRateLimit(), registerController);
authRoutes.post('/google', loginRateLimit(), googleAuthController);
authRoutes.post('/logout', logoutController);
authRoutes.post('/forgot-password', loginRateLimit(), forgotPasswordController);
authRoutes.post('/reset-password', loginRateLimit(), resetPasswordController);
authRoutes.get('/me', meController);
