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

describe('Bookings & Seat Replenishment API Integration', () => {
  let pool: Pool;
  let app: Express;
  let adminToken: string;
  let userToken: string;
  let secondUserToken: string;
  let adminId: string;

  const futureIso = (daysAhead: number): string =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  const pastIso = (hoursAgo: number): string =>
    new Date(Date.now() - hoursAgo * 60 * 60 * 1000).toISOString();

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

    const adminRes = await pool.query<{ id: string }>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin')
       RETURNING id`,
      ['Admin User', 'admin@example.com', passwordHash],
    );
    adminId = adminRes.rows[0].id;

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'Password123',
    });
    adminToken = adminLogin.body.token;

    const user1 = await request(app).post('/api/auth/register').send({
      name: 'Buyer One',
      email: 'buyer1@example.com',
      password: 'Password123',
    });
    userToken = user1.body.token;

    const user2 = await request(app).post('/api/auth/register').send({
      name: 'Buyer Two',
      email: 'buyer2@example.com',
      password: 'Password123',
    });
    secondUserToken = user2.body.token;
  });

  afterAll(async () => {
    await pool.end();
  });

  async function createUpcomingEvent(overrides?: {
    eventCode?: string;
    ticketPrice?: number;
    seatsAvailable?: number;
  }) {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        eventCode: overrides?.eventCode ?? 'EVT-BOOK-1',
        name: 'Jazz Symphony',
        venue: 'City Concert Hall',
        category: 'concert',
        eventDateTime: futureIso(10),
        ticketPrice: overrides?.ticketPrice ?? 45.5,
        seatsAvailable: overrides?.seatsAvailable ?? 20,
      });
    return res.body.event;
  }

  describe('POST /api/events/:id/book', () => {
    it('books tickets (201), decrements seats_available, and snapshots unitPrice/totalPrice even if event price changes later', async () => {
      const event = await createUpcomingEvent({
        ticketPrice: 45.5,
        seatsAvailable: 20,
      });

      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 3 });

      expect(bookRes.status).toBe(201);
      expect(bookRes.body.seatsRemaining).toBe(17);
      expect(bookRes.body.booking).toMatchObject({
        eventId: event.id,
        tickets: 3,
        unitPrice: 45.5,
        totalPrice: 136.5,
        status: 'confirmed',
      });

      // Admin later changes ticket price
      await request(app)
        .put(`/api/events/${event.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ticketPrice: 99.0 });

      const myBookings = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(myBookings.status).toBe(200);
      expect(myBookings.body.bookings[0].unitPrice).toBe(45.5);
      expect(myBookings.body.bookings[0].totalPrice).toBe(136.5);
    });

    it.each([
      ['fractional', { tickets: 1.5 }],
      ['zero', { tickets: 0 }],
      ['negative', { tickets: -2 }],
      ['missing', {}],
    ])(
      'returns 400 Bad Request when tickets is %s without changing seats_available',
      async (_label, payload) => {
        const event = await createUpcomingEvent({ seatsAvailable: 10 });

        const res = await request(app)
          .post(`/api/events/${event.id}/book`)
          .set('Authorization', `Bearer ${userToken}`)
          .send(payload);

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');

        const { rows } = await pool.query<{ seats_available: number }>(
          'SELECT seats_available FROM events WHERE id = $1',
          [event.id],
        );
        expect(rows[0].seats_available).toBe(10);
      },
    );

    it('returns 400 for invalid UUID and 404 for non-existent event UUID', async () => {
      const badUuid = await request(app)
        .post('/api/events/not-a-uuid/book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      const notFound = await request(app)
        .post('/api/events/99999999-9999-4999-8999-999999999999/book')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(badUuid.status).toBe(400);
      expect(notFound.status).toBe(404);
    });

    it('rejects booking an event that has already started (409) without changing seats', async () => {
      const inserted = await pool.query<{ id: string }>(
        `INSERT INTO events (event_code, name, venue, category, event_datetime, ticket_price, seats_available, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        ['EVT-STARTED', 'Started Show', 'Hall', 'concert', pastIso(2), 30, 15, adminId],
      );
      const pastEventId = inserted.rows[0].id;

      const res = await request(app)
        .post(`/api/events/${pastEventId}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(409);
      const { rows } = await pool.query<{ seats_available: number }>(
        'SELECT seats_available FROM events WHERE id = $1',
        [pastEventId],
      );
      expect(rows[0].seats_available).toBe(15);
    });

    it('rejects booking when tickets exceeds seats_available (409) without changing seats', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 3 });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });

      expect(res.status).toBe(409);
      const { rows } = await pool.query<{ seats_available: number }>(
        'SELECT seats_available FROM events WHERE id = $1',
        [event.id],
      );
      expect(rows[0].seats_available).toBe(3);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('enforces admin-only RBAC (401 unauthenticated, 403 user)', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 10 });

      const unauth = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .send({ seats: 10 });

      const forbidden = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 10 });

      expect(unauth.status).toBe(401);
      expect(forbidden.status).toBe(403);
    });

    it('increments seats_available for valid integer seats (200) and handles 400/404', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 10 });

      const okRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(okRes.status).toBe(200);
      expect(okRes.body.event.seatsAvailable).toBe(60);

      const zeroSeats = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });

      const floatSeats = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 2.5 });

      const notFound = await request(app)
        .post('/api/events/99999999-9999-4999-8999-999999999999/add-seats')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 10 });

      expect(zeroSeats.status).toBe(400);
      expect(floatSeats.status).toBe(400);
      expect(notFound.status).toBe(404);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the authenticated user bookings with event summaries ordered newest-first', async () => {
      const event1 = await createUpcomingEvent({
        eventCode: 'EVT-ME-1',
        ticketPrice: 25,
        seatsAvailable: 20,
      });
      const event2 = await createUpcomingEvent({
        eventCode: 'EVT-ME-2',
        ticketPrice: 40,
        seatsAvailable: 20,
      });

      const b1 = await request(app)
        .post(`/api/events/${event1.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      const b2 = await request(app)
        .post(`/api/events/${event2.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      // Second user's booking must not appear in buyer1's /me list
      await request(app)
        .post(`/api/events/${event1.id}/book`)
        .set('Authorization', `Bearer ${secondUserToken}`)
        .send({ tickets: 3 });

      const meRes = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.bookings).toHaveLength(2);
      expect(meRes.body.bookings[0].id).toBe(b2.body.booking.id);
      expect(meRes.body.bookings[1].id).toBe(b1.body.booking.id);
      expect(meRes.body.bookings[0].event).toMatchObject({
        eventCode: 'EVT-ME-2',
        name: 'Jazz Symphony',
        venue: 'City Concert Hall',
        category: 'concert',
      });
      expect(meRes.body.bookings[0].event.eventDateTime).toBeDefined();
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('forbids cancelling another user booking (403)', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 10 });
      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${secondUserToken}`);

      expect(cancelRes.status).toBe(403);
    });

    it('returns 400 for invalid booking UUID and 404 for non-existent booking UUID', async () => {
      const badUuid = await request(app)
        .post('/api/bookings/bad-uuid/cancel')
        .set('Authorization', `Bearer ${userToken}`);

      const notFound = await request(app)
        .post('/api/bookings/99999999-9999-4999-8999-999999999999/cancel')
        .set('Authorization', `Bearer ${userToken}`);

      expect(badUuid.status).toBe(400);
      expect(notFound.status).toBe(404);
    });

    it('cancels confirmed booking (200), restores seats, and rejects double cancellation (409)', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 10 });
      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 4 });

      const bookingId = bookRes.body.booking.id;

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.booking.status).toBe('cancelled');
      expect(cancelRes.body.booking.cancelledAt).toBeTruthy();
      expect(cancelRes.body.seatsRemaining).toBe(10);

      const secondCancel = await request(app)
        .post(`/api/bookings/${bookingId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(secondCancel.status).toBe(409);

      const { rows } = await pool.query<{ seats_available: number }>(
        'SELECT seats_available FROM events WHERE id = $1',
        [event.id],
      );
      expect(rows[0].seats_available).toBe(10);
    });

    it('rejects cancelling a booking once its event has already started (409)', async () => {
      const event = await createUpcomingEvent({ seatsAvailable: 10 });
      const bookRes = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      // Move event start time into the past to simulate event having started
      await pool.query(
        'UPDATE events SET event_datetime = $1 WHERE id = $2',
        [pastIso(1), event.id],
      );

      const cancelRes = await request(app)
        .post(`/api/bookings/${bookRes.body.booking.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(cancelRes.status).toBe(409);

      const { rows } = await pool.query<{ seats_available: number }>(
        'SELECT seats_available FROM events WHERE id = $1',
        [event.id],
      );
      expect(rows[0].seats_available).toBe(8);
    });
  });
});
