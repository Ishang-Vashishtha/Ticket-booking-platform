import { JwtTokenService } from '../../src/services/impl/JwtTokenService';
import { UnauthorizedError } from '../../src/domain/errors/AppError';

describe('JwtTokenService', () => {
  const secret = 'test-jwt-secret-key-at-least-32-characters';
  const tokenService = new JwtTokenService(secret, '1h');

  it('signs and verifies a valid token payload', () => {
    const token = tokenService.sign({
      sub: 'user-123',
      email: 'alice@example.com',
      role: 'user',
    });

    expect(typeof token).toBe('string');
    const decoded = tokenService.verify(token);
    expect(decoded.sub).toBe('user-123');
    expect(decoded.email).toBe('alice@example.com');
    expect(decoded.role).toBe('user');
  });

  it('throws UnauthorizedError when token signature is invalid', () => {
    const otherService = new JwtTokenService('different-secret-key-at-least-32-chars', '1h');
    const token = otherService.sign({
      sub: 'user-123',
      email: 'alice@example.com',
      role: 'user',
    });

    expect(() => tokenService.verify(token)).toThrow(UnauthorizedError);
  });

  it('throws UnauthorizedError when token is malformed', () => {
    expect(() => tokenService.verify('not.a.valid.jwt')).toThrow(UnauthorizedError);
  });

  it('throws UnauthorizedError when token is expired', () => {
    const expiredService = new JwtTokenService(secret, '-1s');
    const expiredToken = expiredService.sign({
      sub: 'user-123',
      email: 'alice@example.com',
      role: 'user',
    });

    expect(() => tokenService.verify(expiredToken)).toThrow(UnauthorizedError);
  });
});
