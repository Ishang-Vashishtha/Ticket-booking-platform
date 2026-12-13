import { RequestHandler } from 'express';
import { SignOptions } from 'jsonwebtoken';
import { Pool } from 'pg';
import { PgTransactionManager } from './config/database';
import { env } from './config/env';
import { AuthController } from './controllers/AuthController';
import { BookingController } from './controllers/BookingController';
import { EventController } from './controllers/EventController';
import { createAuthMiddleware } from './middlewares/authMiddleware';
import { PgBookingRepository } from './repositories/postgres/PgBookingRepository';
import { PgEventRepository } from './repositories/postgres/PgEventRepository';
import { PgUserRepository } from './repositories/postgres/PgUserRepository';
import { AuthService } from './services/impl/AuthService';
import { BcryptPasswordHasher } from './services/impl/BcryptPasswordHasher';
import { BookingService } from './services/impl/BookingService';
import { EventService } from './services/impl/EventService';
import { JwtTokenService } from './services/impl/JwtTokenService';

export interface AppContainer {
  pool: Pool;
  authController: AuthController;
  eventController: EventController;
  bookingController: BookingController;
  authMiddleware: RequestHandler;
}

/**
 * Composition root wiring repositories, services, controllers, and middlewares.
 */
export function createContainer(pool: Pool): AppContainer {
  const transactionManager = new PgTransactionManager(pool);

  const userRepository = new PgUserRepository(pool);
  const eventRepository = new PgEventRepository(pool);
  const bookingRepository = new PgBookingRepository(pool);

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
  const eventService = new EventService(eventRepository, transactionManager);
  const bookingService = new BookingService(
    bookingRepository,
    eventRepository,
    transactionManager,
  );

  const authController = new AuthController(authService);
  const eventController = new EventController(eventService);
  const bookingController = new BookingController(bookingService);
  const authMiddleware = createAuthMiddleware(tokenService);

  return {
    pool,
    authController,
    eventController,
    bookingController,
    authMiddleware,
  };
}
