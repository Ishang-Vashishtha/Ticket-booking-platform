import { NextFunction, Request, Response } from 'express';
import { ZodError, ZodType, ZodTypeDef } from 'zod';
import { ValidationError } from '../domain/errors/AppError';

function formatZodIssues(error: ZodError, fallbackField: string) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || fallbackField,
    message: issue.message,
  }));
}

/**
 * Validates req.body against a Zod schema and replaces req.body with parsed output.
 */
export function validateBody<TOutput, TInput = unknown>(
  schema: ZodType<TOutput, ZodTypeDef, TInput>,
) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(
        new ValidationError(
          'Request validation failed',
          formatZodIssues(parsed.error, 'body'),
        ),
      );
      return;
    }

    req.body = parsed.data;
    next();
  };
}

/**
 * Validates req.query against a Zod schema and attaches parsed output to req.validatedQuery.
 */
export function validateQuery<TOutput, TInput = unknown>(
  schema: ZodType<TOutput, ZodTypeDef, TInput>,
) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      next(
        new ValidationError(
          'Query parameter validation failed',
          formatZodIssues(parsed.error, 'query'),
        ),
      );
      return;
    }

    req.validatedQuery = parsed.data;
    next();
  };
}
