import { Response, NextFunction } from 'express';
import { UserRole } from '@prisma/client';
import { AuthRequest } from '../types';

/**
 * Role-based access control middleware.
 * Accepts a list of allowed roles and rejects requests from users without a matching role.
 */
export function rbacMiddleware(...allowedRoles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    const user = req.user;

    if (!user) {
      res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
          request_id: req.requestId,
        },
      });
      return;
    }

    if (!allowedRoles.includes(user.role)) {
      res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: 'Insufficient permissions',
          request_id: req.requestId,
        },
      });
      return;
    }

    next();
  };
}

/** Shorthand: Admin or Super Admin */
export const adminOnly = rbacMiddleware('admin' as UserRole, 'super_admin' as UserRole);

/** Shorthand: Super Admin only */
export const superAdminOnly = rbacMiddleware('super_admin' as UserRole);

/** Shorthand: any authenticated user */
export const anyRole = rbacMiddleware(
  'user' as UserRole,
  'admin' as UserRole,
  'super_admin' as UserRole
);
