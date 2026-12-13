import { NextFunction, Request, Response } from 'express';
import { UserRole } from '../domain/entities/User';
import { ForbiddenError, UnauthorizedError } from '../domain/errors/AppError';

/**
 * Ensures the authenticated user holds one of the permitted roles.
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError('Insufficient permissions for this action'));
      return;
    }

    next();
  };
}
