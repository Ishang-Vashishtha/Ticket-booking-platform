import jwt, { SignOptions } from 'jsonwebtoken';
import { UnauthorizedError } from '../../domain/errors/AppError';
import { UserRole } from '../../domain/entities/User';
import { ITokenService, TokenPayload } from '../interfaces/ITokenService';

function isValidRole(role: unknown): role is UserRole {
  return role === 'user' || role === 'admin';
}

export class JwtTokenService implements ITokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: SignOptions['expiresIn'] = '1d',
  ) {}

  sign(payload: TokenPayload): string {
    return jwt.sign(payload, this.secret, { expiresIn: this.expiresIn });
  }

  verify(token: string): TokenPayload {
    try {
      const decoded = jwt.verify(token, this.secret);
      if (
        typeof decoded !== 'object' ||
        decoded === null ||
        typeof decoded.sub !== 'string' ||
        typeof decoded.email !== 'string' ||
        !isValidRole(decoded.role)
      ) {
        throw new UnauthorizedError('Invalid authentication token');
      }

      return {
        sub: decoded.sub,
        email: decoded.email,
        role: decoded.role,
      };
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        throw error;
      }
      throw new UnauthorizedError('Invalid or expired authentication token');
    }
  }
}
