import { Router } from 'express';
import { AuthController } from '../controllers/AuthController';
import { asyncHandler } from '../middlewares/asyncHandler';
import { validateBody } from '../middlewares/validateRequest';
import { loginSchema, registerSchema } from '../validators/authValidators';

export function createAuthRouter(authController: AuthController): Router {
  const router = Router();

  router.post(
    '/register',
    validateBody(registerSchema),
    asyncHandler(authController.register),
  );

  router.post(
    '/login',
    validateBody(loginSchema),
    asyncHandler(authController.login),
  );

  return router;
}
