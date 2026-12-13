import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { ValidationError } from '../domain/errors/AppError';

const uuidSchema = z.string().uuid();

/**
 * Validates that the specified route parameter is a well-formed UUID.
 */
export function validateUuidParam(paramName: string = 'id') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const value = req.params[paramName];
    const parsed = uuidSchema.safeParse(value);

    if (!parsed.success) {
      next(
        new ValidationError('Invalid resource identifier', [
          {
            field: paramName,
            message: `${paramName} must be a valid UUID`,
          },
        ]),
      );
      return;
    }

    next();
  };
}
