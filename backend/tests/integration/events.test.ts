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

describe('Events API Integration (/api/events)', () => {
  let pool: Pool;
  let app: Express;
  let adminToken: string;
  let userToken: string;
  let adminId: string;
  let userId: string;

  const futureIso = (daysAhead: number): string =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

  const pastIso = (daysAgo: number): string =>
    new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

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

    const adminInsert = await pool.query<{ id: string }>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin')
       RETURNING id`,
      ['Admin User', 'admin@example.com', passwordHash],
    );
    adminId = adminInsert.rows[0].id;

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@example.com',
      password: 'Password123',
    });
    adminToken = adminLogin.body.token;

    const userRegister = await request(app).post('/api/auth/register').send({
      name: 'Regular User',
      email: 'user@example.com',
      password: 'Password123',
    });
    userToken = userRegister.body.token;
    userId = userRegister.body.user.id;
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('Authentication & RBAC Enforcement', () => {
    it('returns 401 Unauthorized on all /api/events endpoints when unauthenticated', async () => {
      const dummyId = '22222222-2222-4222-8222-222222222222';

      const responses = await Promise.all([
        request(app).get('/api/events'),
        request(app).get('/api/events/search'),
        request(app).post('/api/events').send({}),
        request(app).put(`/api/events/${dummyId}`).send({}),
        request(app).delete(`/api/events/${dummyId}`),
      ]);

      for (const res of responses) {
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('UNAUTHORIZED');
      }
    });

    it('returns 403 Forbidden for standard user on admin-only event endpoints', async () => {
      const dummyId = '22222222-2222-4222-8222-222222222222';

      const postRes = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          eventCode: 'EVT-USER',
          name: 'Blocked Event',
          venue: 'Arena',
          category: 'concert',
          eventDateTime: futureIso(5),
          ticketPrice: 50,
          seatsAvailable: 100,
        });

      const putRes = await request(app)
        .put(`/api/events/${dummyId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Blocked Update' });

      const deleteRes = await request(app)
        .delete(`/api/events/${dummyId}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(postRes.status).toBe(403);
      expect(putRes.status).toBe(403);
      expect(deleteRes.status).toBe(403);
    });
  });

  describe('POST /api/events', () => {
    it('creates a new event (201) when called by admin', async () => {
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-101',
          name: 'Synthwave Live',
          venue: 'Grand Hall',
          category: 'concert',
          eventDateTime: futureIso(10),
          ticketPrice: 75.5,
          seatsAvailable: 200,
        });

      expect(response.status).toBe(201);
      expect(response.body.event).toMatchObject({
        eventCode: 'EVT-101',
        name: 'Synthwave Live',
        venue: 'Grand Hall',
        category: 'concert',
        ticketPrice: 75.5,
        seatsAvailable: 200,
        createdBy: adminId,
      });
    });

    it('enforces case-insensitive eventCode uniqueness (409 Conflict)', async () => {
      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-101',
          name: 'First Event',
          venue: 'Hall A',
          category: 'concert',
          eventDateTime: futureIso(5),
          ticketPrice: 40,
          seatsAvailable: 50,
        });

      const duplicate = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'evt-101',
          name: 'Duplicate Code Event',
          venue: 'Hall B',
          category: 'concert',
          eventDateTime: futureIso(6),
          ticketPrice: 45,
          seatsAvailable: 60,
        });

      expect(duplicate.status).toBe(409);
      expect(duplicate.body.error.code).toBe('CONFLICT');
    });

    it('returns 400 for invalid event payload', async () => {
      const response = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: '',
          name: 'Bad Event',
          venue: 'Hall',
          category: 'concert',
          eventDateTime: futureIso(5),
          ticketPrice: -10,
          seatsAvailable: -1,
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/events', () => {
    it('returns only upcoming events sorted chronologically ASC, excluding past events', async () => {
      // Insert a past event directly in DB
      await pool.query(
        `INSERT INTO events (event_code, name, venue, category, event_datetime, ticket_price, seats_available, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        ['EVT-PAST', 'Past Show', 'Old Venue', 'theatre', pastIso(2), 30, 10, adminId],
      );

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-LATER',
          name: 'Later Show',
          venue: 'Arena',
          category: 'concert',
          eventDateTime: futureIso(20),
          ticketPrice: 50,
          seatsAvailable: 100,
        });

      await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-SOONER',
          name: 'Sooner Show',
          venue: 'Arena',
          category: 'sports',
          eventDateTime: futureIso(3),
          ticketPrice: 35,
          seatsAvailable: 80,
        });

      const response = await request(app)
        .get('/api/events')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(2);
      expect(response.body.events.map((e: { eventCode: string }) => e.eventCode)).toEqual([
        'EVT-SOONER',
        'EVT-LATER',
      ]);
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      const fixtures = [
        {
          eventCode: 'EVT-CONCERT-1',
          name: 'Midnight Jazz Night',
          venue: 'Blue Note Club',
          category: 'Concert',
          eventDateTime: futureIso(5),
          ticketPrice: 50,
          seatsAvailable: 40,
        },
        {
          eventCode: 'EVT-CONF-1',
          name: 'TypeScript Summit',
          venue: 'Tech Convention Center',
          category: 'conference',
          eventDateTime: futureIso(15),
          ticketPrice: 199.99,
          seatsAvailable: 300,
        },
        {
          eventCode: 'EVT-SPORTS-1',
          name: 'City Derby Finals',
          venue: 'National Stadium',
          category: 'sports',
          eventDateTime: futureIso(30),
          ticketPrice: 120,
          seatsAvailable: 500,
        },
      ];

      for (const item of fixtures) {
        await request(app)
          .post('/api/events')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(item);
      }
    });

    it('filters by partial case-insensitive name and venue', async () => {
      const response = await request(app)
        .get('/api/events/search')
        .query({ name: 'jazz', venue: 'blue note' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe('EVT-CONCERT-1');
    });

    it('filters by case-insensitive category and price range', async () => {
      const response = await request(app)
        .get('/api/events/search')
        .query({ category: 'CONFERENCE', minPrice: '150', maxPrice: '250' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe('EVT-CONF-1');
    });

    it('filters by date range (startDate / endDate)', async () => {
      const response = await request(app)
        .get('/api/events/search')
        .query({ startDate: futureIso(10), endDate: futureIso(20) })
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.events[0].eventCode).toBe('EVT-CONF-1');
    });

    it('returns 400 for invalid search criteria (startDate > endDate, minPrice > maxPrice, negative price, malformed date)', async () => {
      const badDateRange = await request(app)
        .get('/api/events/search')
        .query({ startDate: futureIso(20), endDate: futureIso(5) })
        .set('Authorization', `Bearer ${userToken}`);

      const badPriceRange = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '100', maxPrice: '50' })
        .set('Authorization', `Bearer ${userToken}`);

      const negativePrice = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '-10' })
        .set('Authorization', `Bearer ${userToken}`);

      const malformedDate = await request(app)
        .get('/api/events/search')
        .query({ startDate: 'not-a-date' })
        .set('Authorization', `Bearer ${userToken}`);

      expect(badDateRange.status).toBe(400);
      expect(badPriceRange.status).toBe(400);
      expect(negativePrice.status).toBe(400);
      expect(malformedDate.status).toBe(400);
    });
  });

  describe('PUT /api/events/:id', () => {
    let eventId: string;
    let secondEventId: string;

    beforeEach(async () => {
      const first = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-EDIT-1',
          name: 'Original Name',
          venue: 'Original Venue',
          category: 'theatre',
          eventDateTime: futureIso(10),
          ticketPrice: 60,
          seatsAvailable: 120,
        });
      eventId = first.body.event.id;

      const second = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-EDIT-2',
          name: 'Second Event',
          venue: 'Second Venue',
          category: 'theatre',
          eventDateTime: futureIso(12),
          ticketPrice: 70,
          seatsAvailable: 90,
        });
      secondEventId = second.body.event.id;
    });

    it('updates event details (200 OK)', async () => {
      const response = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Updated Name',
          ticketPrice: 85.25,
        });

      expect(response.status).toBe(200);
      expect(response.body.event.name).toBe('Updated Name');
      expect(response.body.event.ticketPrice).toBe(85.25);
      expect(response.body.event.eventCode).toBe('EVT-EDIT-1');
    });

    it('rejects duplicate eventCode belonging to another event (409 Conflict)', async () => {
      const response = await request(app)
        .put(`/api/events/${secondEventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'evt-edit-1' });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');
    });

    it('returns 404 Not Found for non-existent UUID', async () => {
      const response = await request(app)
        .put('/api/events/99999999-9999-4999-8999-999999999999')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Ghost Event' });

      expect(response.status).toBe(404);
    });

    it('returns 400 Bad Request for invalid UUID or invalid body', async () => {
      const invalidUuid = await request(app)
        .put('/api/events/invalid-uuid')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated' });

      const emptyBody = await request(app)
        .put(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});

      expect(invalidUuid.status).toBe(400);
      expect(emptyBody.status).toBe(400);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('deletes an event with no bookings (204 No Content)', async () => {
      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-DEL-1',
          name: 'Deletable Event',
          venue: 'Club',
          category: 'concert',
          eventDateTime: futureIso(8),
          ticketPrice: 25,
          seatsAvailable: 40,
        });

      const deleteRes = await request(app)
        .delete(`/api/events/${created.body.event.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(deleteRes.status).toBe(204);
    });

    it('returns 404 Not Found when deleting a non-existent UUID', async () => {
      const response = await request(app)
        .delete('/api/events/99999999-9999-4999-8999-999999999999')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(404);
    });

    it('returns 400 Bad Request when deleting with an invalid UUID', async () => {
      const response = await request(app)
        .delete('/api/events/not-a-uuid')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(400);
    });

    it('rejects deleting an event that has existing bookings (409 Conflict via ON DELETE RESTRICT)', async () => {
      const created = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          eventCode: 'EVT-BOOKED',
          name: 'Booked Event',
          venue: 'Arena',
          category: 'concert',
          eventDateTime: futureIso(8),
          ticketPrice: 50,
          seatsAvailable: 40,
        });

      const eventId = created.body.event.id;
      await pool.query(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_price, status)
         VALUES ($1, $2, 2, 50.00, 100.00, 'confirmed')`,
        [userId, eventId],
      );

      const deleteRes = await request(app)
        .delete(`/api/events/${eventId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(deleteRes.status).toBe(409);
      expect(deleteRes.body.error.code).toBe('CONFLICT');
    });
  });
});
