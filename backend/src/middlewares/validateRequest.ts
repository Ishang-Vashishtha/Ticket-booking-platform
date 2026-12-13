import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';
import { ValidationError } from '../domain/errors/AppError';

/**
 * Validates req.body against a Zod schema and replaces req.body with parsed output.
 */
export function validateBody<T>(schema: ZodSchema<T>) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      }));
      next(new ValidationError('Request validation failed', details));
      return;
    }

    req.body = parsed.data;
    next();
  };
}
