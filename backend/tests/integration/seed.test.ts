import { Pool } from 'pg';
import { seedDatabase } from '../../src/db/seeds/seed';
import {
  createTestPool,
  initializeTestDatabase,
  resetTestDatabase,
} from '../helpers/testDb';

describe('Database Seed Idempotency (ticket_booking_test)', () => {
  let pool: Pool;

  beforeAll(async () => {
    pool = createTestPool();
    await initializeTestDatabase(pool);
  });

  beforeEach(async () => {
    await resetTestDatabase(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it('idempotently seeds 1 admin, 3 standard users, and 5 upcoming events across all categories', async () => {
    await seedDatabase(pool);
    // Run a second time to verify idempotency
    await seedDatabase(pool);

    const { rows: users } = await pool.query<{ email: string; role: string }>(
      'SELECT email, role FROM users ORDER BY email;',
    );
    expect(users).toHaveLength(4);
    expect(users.filter((u) => u.role === 'admin')).toHaveLength(1);
    expect(users.filter((u) => u.role === 'user')).toHaveLength(3);
    expect(users.map((u) => u.email)).toEqual(
      expect.arrayContaining([
        'admin@ticketledger.local',
        'aarav@ticketledger.local',
        'priya@ticketledger.local',
        'rohan@ticketledger.local',
      ]),
    );

    const { rows: events } = await pool.query<{
      category: string;
      seats_available: number;
    }>('SELECT category, seats_available FROM events;');
    expect(events).toHaveLength(5);
    expect(events.some((e) => e.seats_available === 0)).toBe(true);
    expect(events.some((e) => e.seats_available > 0 && e.seats_available <= 5)).toBe(
      true,
    );
    expect(new Set(events.map((e) => e.category))).toEqual(
      new Set(['concert', 'conference', 'sports', 'theatre']),
    );
  });
});
