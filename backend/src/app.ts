import cors from 'cors';
import express, { Express } from 'express';
import { AppContainer } from './container';
import { NotFoundError, ServiceUnavailableError } from './domain/errors/AppError';
import { asyncHandler } from './middlewares/asyncHandler';
import { errorHandler } from './middlewares/errorHandler';
import { createAuthRouter } from './routes/authRoutes';
import { createBookingRouter } from './routes/bookingRoutes';
import { createEventRouter } from './routes/eventRoutes';

/**
 * Builds the configured Express application from an injected dependency container.
 */
export function createApp(container: AppContainer): Express {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get(
    '/api/health',
    asyncHandler(async (_req, res) => {
      try {
        await container.pool.query('SELECT 1');
        res.status(200).json({ status: 'ok', database: 'connected' });
      } catch {
        throw new ServiceUnavailableError('Database connection unavailable');
      }
    }),
  );

  app.use('/api/auth', createAuthRouter(container.authController));
  app.use(
    '/api/events',
    createEventRouter(
      container.eventController,
      container.bookingController,
      container.authMiddleware,
    ),
  );
  app.use(
    '/api/bookings',
    createBookingRouter(container.bookingController, container.authMiddleware),
  );

  app.use((_req, _res, next) => {
    next(new NotFoundError('Route not found'));
  });

  app.use(errorHandler);

  return app;
}
