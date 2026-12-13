import { NextFunction, Request, Response } from 'express';
import { validateUuidParam } from '../../src/middlewares/validateUuidParam';
import { ValidationError } from '../../src/domain/errors/AppError';

describe('validateUuidParam middleware', () => {
  let res: Partial<Response>;
  let next: jest.MockedFunction<NextFunction>;

  beforeEach(() => {
    res = {};
    next = jest.fn();
  });

  it('calls next() with no error for a valid UUID param', () => {
    const middleware = validateUuidParam('id');
    const req = {
      params: { id: '22222222-2222-4222-8222-222222222222' },
    } as unknown as Request;

    middleware(req, res as Response, next);

    expect(next).toHaveBeenCalledWith();
  });

  it('calls next with ValidationError for an invalid UUID param', () => {
    const middleware = validateUuidParam('id');
    const req = {
      params: { id: 'not-a-uuid' },
    } as unknown as Request;

    middleware(req, res as Response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0]).toBeInstanceOf(ValidationError);
  });
});
