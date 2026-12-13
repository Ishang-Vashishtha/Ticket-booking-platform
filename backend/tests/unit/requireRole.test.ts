import { NextFunction, Request, Response } from 'express';
import { requireRole } from '../../src/middlewares/requireRole';
import { ForbiddenError, UnauthorizedError } from '../../src/domain/errors/AppError';

describe('requireRole middleware', () => {
  let res: Partial<Response>;
  let next: jest.MockedFunction<NextFunction>;

  beforeEach(() => {
    res = {};
    next = jest.fn();
  });

  it('passes UnauthorizedError when req.user is missing', () => {
    const middleware = requireRole('admin');
    const req = {} as Request;

    middleware(req, res as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0]).toBeInstanceOf(UnauthorizedError);
  });

  it('passes ForbiddenError when user role is not permitted', () => {
    const middleware = requireRole('admin');
    const req = {
      user: { id: 'user-1', email: 'user@example.com', role: 'user' },
    } as Request;

    middleware(req, res as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0]).toBeInstanceOf(ForbiddenError);
  });

  it('calls next() with no error when user has an allowed role', () => {
    const middleware = requireRole('admin');
    const req = {
      user: { id: 'admin-1', email: 'admin@example.com', role: 'admin' },
    } as Request;

    middleware(req, res as Response, next);

    expect(next).toHaveBeenCalledWith();
  });
});
