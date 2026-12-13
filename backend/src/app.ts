import cors from 'cors';
import express, { Express } from 'express';
import { AppContainer } from './container';
import { NotFoundError } from './domain/errors/AppError';
import { errorHandler } from './middlewares/errorHandler';
import { createAuthRouter } from './routes/authRoutes';

/**
 * Builds the configured Express application from an injected dependency container.
 */
export function createApp(container: AppContainer): Express {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', async (_req, res, next) => {
    try {
      await container.pool.query('SELECT 1');
      res.status(200).json({ status: 'ok', database: 'connected' });
    } catch (error) {
      next(error);
    }
  });

  app.use('/api/auth', createAuthRouter(container.authController));

  app.use((_req, _res, next) => {
    next(new NotFoundError('Route not found'));
  });

  app.use(errorHandler);

  return app;
}
