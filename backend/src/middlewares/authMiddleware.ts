import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../domain/errors/AppError';
import { ITokenService } from '../services/interfaces/ITokenService';

/**
 * Extracts and verifies the Bearer JWT and populates req.user.
 */
export function createAuthMiddleware(tokenService: ITokenService) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new UnauthorizedError('Authentication token is required'));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(new UnauthorizedError('Authentication token is required'));
      return;
    }

    try {
      const payload = tokenService.verify(token);
      req.user = {
        id: payload.sub,
        email: payload.email,
        role: payload.role,
      };
      next();
    } catch (error) {
      next(error);
    }
  };
}
