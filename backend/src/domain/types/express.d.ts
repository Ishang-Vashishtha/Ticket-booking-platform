import { AuthenticatedUser } from '../entities/User';

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      validatedQuery?: unknown;
    }
  }
}

export {};
