import request from 'supertest';
import { Pool } from 'pg';
import { Express } from 'express';
import { createApp } from '../../src/app';
import { createContainer } from '../../src/container';
import {
  createTestPool,
  initializeTestDatabase,
  resetTestDatabase,
} from '../helpers/testDb';

describe('Auth API Integration (/api/auth)', () => {
  let pool: Pool;
  let app: Express;

  beforeAll(async () => {
    pool = createTestPool();
    await initializeTestDatabase(pool);
    const container = createContainer(pool);
    app = createApp(container);
  });

  beforeEach(async () => {
    await resetTestDatabase(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user (201), normalizes email, and returns JWT', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Jane Doe',
        email: 'Jane.Doe@Example.COM',
        password: 'Password123',
      });

      expect(response.status).toBe(201);
      expect(response.body.token).toBeTruthy();
      expect(response.body.user).toMatchObject({
        name: 'Jane Doe',
        email: 'jane.doe@example.com',
        role: 'user',
      });
      expect(response.body.user).not.toHaveProperty('passwordHash');
    });

    it('ignores client-supplied role and always assigns user role', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Privilege Attempt',
        email: 'attacker@example.com',
        password: 'Password123',
        role: 'admin',
      });

      expect(response.status).toBe(201);
      expect(response.body.user.role).toBe('user');

      const { rows } = await pool.query<{ role: string }>(
        'SELECT role FROM users WHERE email = $1',
        ['attacker@example.com'],
      );
      expect(rows[0].role).toBe('user');
    });

    it.each([
      ['too short', 'Pass1'],
      ['too long', 'A1' + 'a'.repeat(71)],
      ['missing number', 'PasswordOnly'],
      ['missing letter', '12345678'],
    ])('returns 400 when password is %s', async (_label, invalidPassword) => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Jane Doe',
        email: 'jane@example.com',
        password: invalidPassword,
      });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 409 when registering with an email already in use (case-insensitive)', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'First User',
        email: 'duplicate@example.com',
        password: 'Password123',
      });

      const response = await request(app).post('/api/auth/register').send({
        name: 'Second User',
        email: 'DUPLICATE@example.com',
        password: 'Password123',
      });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Login User',
        email: 'login@example.com',
        password: 'Password123',
      });
    });

    it('logs in with valid credentials (200) and returns JWT', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: 'LOGIN@example.com',
        password: 'Password123',
      });

      expect(response.status).toBe(200);
      expect(response.body.token).toBeTruthy();
      expect(response.body.user).toMatchObject({
        name: 'Login User',
        email: 'login@example.com',
        role: 'user',
      });
      expect(response.body.user).not.toHaveProperty('passwordHash');
    });

    it('returns standardized 401 error for wrong password', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: 'login@example.com',
        password: 'WrongPassword1',
      });

      expect(response.status).toBe(401);
      expect(response.body.error).toEqual({
        code: 'UNAUTHORIZED',
        message: 'Invalid email or password',
      });
    });

    it('returns standardized 401 error for unknown email', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: 'nonexistent@example.com',
        password: 'Password123',
      });

      expect(response.status).toBe(401);
      expect(response.body.error).toEqual({
        code: 'UNAUTHORIZED',
        message: 'Invalid email or password',
      });
    });

    it('returns 400 for malformed login request body', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: 'not-an-email',
        password: '',
      });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
