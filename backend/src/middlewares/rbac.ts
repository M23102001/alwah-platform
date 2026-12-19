import type { MiddlewareHandler } from 'hono';
import type { Bindings, UserRole, Variables } from '../types/env';
import { fail } from '../utils/response';

export function requireRole(
  ...allowedRoles: UserRole[]
): MiddlewareHandler<{ Bindings: Bindings; Variables: Variables }> {
  return async (c, next) => {
    const user = c.get('user');
    if (!user) {
      return fail(c, 'غير مصرح بالوصول', 401, 'UNAUTHORIZED');
    }

    if (!allowedRoles.includes(user.role)) {
      return fail(c, 'ليس لديك صلاحية تنفيذ هذا الإجراء', 403, 'FORBIDDEN');
    }

    return next();
  };
}
