import { createApp } from './app';
import { createPool } from './config/database';
import { env } from './config/env';
import { createContainer } from './container';
import { runMigrations } from './db/migrate';
import { seedDatabase } from './db/seeds/seed';

async function bootstrap(): Promise<void> {
  const pool = createPool(env.databaseUrl);
  await runMigrations(pool);
  await seedDatabase(pool);

  const container = createContainer(pool);
  const app = createApp(container);

  const server = app.listen(env.port, () => {
    console.log(`Server listening on port ${env.port}`);
  });

  const shutdown = async (signal: string) => {
    console.log(`Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
