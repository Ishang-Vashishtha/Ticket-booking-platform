import { RequestHandler } from 'express';
import { SignOptions } from 'jsonwebtoken';
import { Pool } from 'pg';
import { env } from './config/env';
import { AuthController } from './controllers/AuthController';
import { createAuthMiddleware } from './middlewares/authMiddleware';
import { PgUserRepository } from './repositories/postgres/PgUserRepository';
import { AuthService } from './services/impl/AuthService';
import { BcryptPasswordHasher } from './services/impl/BcryptPasswordHasher';
import { JwtTokenService } from './services/impl/JwtTokenService';

export interface AppContainer {
  pool: Pool;
  authController: AuthController;
  authMiddleware: RequestHandler;
}

/**
 * Composition root wiring repositories, services, controllers, and middlewares.
 */
export function createContainer(pool: Pool): AppContainer {
  const userRepository = new PgUserRepository(pool);
  const passwordHasher = new BcryptPasswordHasher(env.bcryptSaltRounds);
  const tokenService = new JwtTokenService(
    env.jwtSecret,
    env.jwtExpiresIn as SignOptions['expiresIn'],
  );
  const authService = new AuthService(
    userRepository,
    passwordHasher,
    tokenService,
  );
  const authController = new AuthController(authService);
  const authMiddleware = createAuthMiddleware(tokenService);

  return {
    pool,
    authController,
    authMiddleware,
  };
}
