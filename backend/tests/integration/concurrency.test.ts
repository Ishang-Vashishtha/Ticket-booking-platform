import request from 'supertest';
import { Pool } from 'pg';
import { Express } from 'express';
import { createApp } from '../../src/app';
import { createContainer } from '../../src/container';
import { BcryptPasswordHasher } from '../../src/services/impl/BcryptPasswordHasher';
import {
  createTestPool,
  initializeTestDatabase,
  resetTestDatabase,
} from '../helpers/testDb';

describe('Concurrency & Pessimistic Row-Locking Stress Tests (ticket_booking_test)', () => {
  let pool: Pool;
  let app: Express;
  let adminToken: string;
  let userTokens: string[];

  const futureIso = (daysAhead: number): string =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  beforeAll(async () => {
    pool = createTestPool();
    await initializeTestDatabase(pool);
    const container = createContainer(pool);
    app = createApp(container);
  });

  beforeEach(async () => {
    await resetTestDatabase(pool);

    const hasher = new BcryptPasswordHasher(4);
    const passwordHash = await hasher.hash('Password123');

    await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin')`,
      ['Admin User', 'admin@example.com', passwordHash],
    );

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'Password123',
    });
    adminToken = adminLogin.body.token;

    userTokens = [];
    for (let i = 0; i < 10; i++) {
      const reg = await request(app).post('/api/auth/register').send({
        name: `User ${i}`,
        email: `concurrent${i}@example.com`,
        password: 'Password123',
      });
      userTokens.push(reg.body.token);
    }
  });

  afterAll(async () => {
    await pool.end();
  });

  async function createEvent(seatsAvailable: number) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: `EVT-RACE-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: 'High Contention Event',
        venue: 'Main Stadium',
        category: 'concert',
        eventDateTime: futureIso(10),
        ticketPrice: 50,
        seatsAvailable,
      });
    return res.body.event;
  }

  it('prevents overselling when 10 concurrent requests book 2 tickets each on a 5-seat event', async () => {
    const event = await createEvent(5);

    const responses = await Promise.all(
      userTokens.map((token) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 2 }),
      ),
    );

    const createdCount = responses.filter((r) => r.status === 201).length;
    const conflictCount = responses.filter((r) => r.status === 409).length;

    expect(createdCount).toBe(2);
    expect(conflictCount).toBe(8);

    const { rows: eventRows } = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [event.id],
    );
    expect(eventRows[0].seats_available).toBe(1);

    const { rows: bookingStats } = await pool.query<{ total_tickets: string }>(
      `SELECT COALESCE(SUM(tickets), 0)::text AS total_tickets
       FROM bookings
       WHERE event_id = $1 AND status = 'confirmed'`,
      [event.id],
    );
    expect(Number(bookingStats[0].total_tickets)).toBe(4);
  });

  it('allows strictly 1 winner when 5 concurrent buyers race for 1 remaining seat', async () => {
    const event = await createEvent(1);

    const responses = await Promise.all(
      userTokens.slice(0, 5).map((token) =>
        request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 1 }),
      ),
    );

    const createdCount = responses.filter((r) => r.status === 201).length;
    const conflictCount = responses.filter((r) => r.status === 409).length;

    expect(createdCount).toBe(1);
    expect(conflictCount).toBe(4);

    const { rows } = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [event.id],
    );
    expect(rows[0].seats_available).toBe(0);
  });

  it('prevents double-cancellation when 5 concurrent cancel requests hit the same booking', async () => {
    const event = await createEvent(10);
    const buyerToken = userTokens[0];

    const bookRes = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ tickets: 3 });

    const bookingId = bookRes.body.booking.id;

    const responses = await Promise.all(
      Array.from({ length: 5 }, () =>
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set('Authorization', `Bearer ${buyerToken}`),
      ),
    );

    const successCount = responses.filter((r) => r.status === 200).length;
    const conflictCount = responses.filter((r) => r.status === 409).length;

    expect(successCount).toBe(1);
    expect(conflictCount).toBe(4);

    const { rows } = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [event.id],
    );
    expect(rows[0].seats_available).toBe(10);
  });

  it('handles mixed concurrent bookings and admin add-seats without lost updates or deadlocks', async () => {
    const initialSeats = 4;
    const event = await createEvent(initialSeats);

    const bookRequests = userTokens.slice(0, 8).map((token) =>
      request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${token}`)
        .send({ tickets: 2 }),
    );

    const addSeatsRequests = [5, 5].map((seats) =>
      request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats }),
    );

    const allResponses = await Promise.all([...bookRequests, ...addSeatsRequests]);

    // Every request must complete cleanly with an expected business status (no 500/deadlock).
    for (const res of allResponses) {
      expect([200, 201, 409]).toContain(res.status);
    }

    const addSeatsSuccesses = allResponses.filter((r) => r.status === 200).length;
    expect(addSeatsSuccesses).toBe(2);
    const totalAdded = 10;

    const { rows: bookingRows } = await pool.query<{ total_booked: string }>(
      `SELECT COALESCE(SUM(tickets), 0)::text AS total_booked
       FROM bookings
       WHERE event_id = $1 AND status = 'confirmed'`,
      [event.id],
    );
    const confirmedBooked = Number(bookingRows[0].total_booked);

    const { rows: eventRows } = await pool.query<{ seats_available: number }>(
      'SELECT seats_available FROM events WHERE id = $1',
      [event.id],
    );

    expect(eventRows[0].seats_available).toBeGreaterThanOrEqual(0);
    expect(eventRows[0].seats_available).toBe(
      initialSeats + totalAdded - confirmedBooked,
    );
  });
});
