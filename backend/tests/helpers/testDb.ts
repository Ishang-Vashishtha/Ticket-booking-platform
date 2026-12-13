import { Pool } from 'pg';
import { runMigrations } from '../../src/db/migrate';

export function getTestDatabaseUrl(): string {
  return (
    process.env.TEST_DATABASE_URL ||
    'postgresql://postgres:postgres@db:5432/ticket_booking_test'
  );
}

export function createTestPool(): Pool {
  return new Pool({
    connectionString: getTestDatabaseUrl(),
  });
}

export async function initializeTestDatabase(pool: Pool): Promise<void> {
  await runMigrations(pool);
}

export async function resetTestDatabase(pool: Pool): Promise<void> {
  await pool.query('TRUNCATE TABLE bookings, events, users RESTART IDENTITY CASCADE');
}
