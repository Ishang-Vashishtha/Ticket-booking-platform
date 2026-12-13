import { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Wraps async Express route handlers so rejected promises reach errorHandler.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
}
