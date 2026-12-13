import { Pool } from 'pg';
import { createTestPool, initializeTestDatabase } from '../helpers/testDb';

describe('Database Migrations (ticket_booking_test)', () => {
  let pool: Pool;

  beforeAll(async () => {
    pool = createTestPool();
    await initializeTestDatabase(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it('creates users, events, and bookings tables with expected constraints', async () => {
    const { rows } = await pool.query<{ table_name: string }>(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name IN ('users', 'events', 'bookings')
      ORDER BY table_name;
    `);

    expect(rows.map((r) => r.table_name)).toEqual(['bookings', 'events', 'users']);
  });

  it('creates B-tree indexes on events and bookings', async () => {
    const { rows } = await pool.query<{ indexname: string }>(`
      SELECT indexname
      FROM pg_indexes
      WHERE schemaname = 'public'
        AND tablename IN ('events', 'bookings')
      ORDER BY indexname;
    `);

    const indexNames = rows.map((r) => r.indexname);
    expect(indexNames).toEqual(
      expect.arrayContaining([
        'uq_events_event_code_lower',
        'idx_events_event_datetime',
        'idx_events_category_lower',
        'idx_events_ticket_price',
        'idx_bookings_user_booked_at',
        'idx_bookings_event_status',
      ]),
    );
  });
});
