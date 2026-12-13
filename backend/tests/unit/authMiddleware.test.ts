import { NextFunction, Request, Response } from 'express';
import { createAuthMiddleware } from '../../src/middlewares/authMiddleware';
import { ITokenService } from '../../src/services/interfaces/ITokenService';
import { UnauthorizedError } from '../../src/domain/errors/AppError';

describe('authMiddleware', () => {
  let tokenService: jest.Mocked<ITokenService>;
  let res: Partial<Response>;
  let next: jest.MockedFunction<NextFunction>;

  beforeEach(() => {
    tokenService = {
      sign: jest.fn(),
      verify: jest.fn(),
    };
    res = {};
    next = jest.fn();
  });

  it('calls next with UnauthorizedError when Authorization header is missing', () => {
    const middleware = createAuthMiddleware(tokenService);
    const req = { headers: {} } as Request;

    middleware(req, res as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
  });

  it('calls next with UnauthorizedError when Authorization header is not Bearer scheme', () => {
    const middleware = createAuthMiddleware(tokenService);
    const req = { headers: { authorization: 'Basic abc123' } } as Request;

    middleware(req, res as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
  });

  it('calls next with UnauthorizedError when token verification fails', () => {
    tokenService.verify.mockImplementation(() => {
      throw new UnauthorizedError('Invalid token');
    });
    const middleware = createAuthMiddleware(tokenService);
    const req = { headers: { authorization: 'Bearer bad-token' } } as Request;

    middleware(req, res as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
  });

  it('attaches authenticated user to req.user and calls next() on valid token', () => {
    tokenService.verify.mockReturnValue({
      sub: 'user-1',
      email: 'alice@example.com',
      role: 'user',
    });
    const middleware = createAuthMiddleware(tokenService);
    const req = { headers: { authorization: 'Bearer valid-token' } } as Request;

    middleware(req, res as Response, next);

    expect(tokenService.verify).toHaveBeenCalledWith('valid-token');
    expect(req.user).toEqual({
      id: 'user-1',
      email: 'alice@example.com',
      role: 'user',
    });
    expect(next).toHaveBeenCalledWith();
  });
});
