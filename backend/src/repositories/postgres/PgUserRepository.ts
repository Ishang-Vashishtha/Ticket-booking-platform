import { Pool } from 'pg';
import { User, UserRole } from '../../domain/entities/User';
import { ConflictError } from '../../domain/errors/AppError';
import {
  CreateUserInput,
  IUserRepository,
} from '../interfaces/IUserRepository';

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

function mapUserRow(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class PgUserRepository implements IUserRepository {
  constructor(private readonly pool: Pool) {}

  async create(input: CreateUserInput): Promise<User> {
    const query = `
      INSERT INTO users (name, email, password_hash, role)
      VALUES ($1, $2, $3, $4)
      RETURNING id, name, email, password_hash, role, created_at, updated_at;
    `;

    try {
      const { rows } = await this.pool.query<UserRow>(query, [
        input.name,
        input.email.trim().toLowerCase(),
        input.passwordHash,
        input.role,
      ]);
      return mapUserRow(rows[0]);
    } catch (error) {
      const pgError = error as { code?: string };
      if (pgError.code === '23505') {
        throw new ConflictError('Email is already registered');
      }
      throw error;
    }
  }

  async findByEmail(email: string): Promise<User | null> {
    const query = `
      SELECT id, name, email, password_hash, role, created_at, updated_at
      FROM users
      WHERE email = $1;
    `;
    const { rows } = await this.pool.query<UserRow>(query, [
      email.trim().toLowerCase(),
    ]);
    return rows[0] ? mapUserRow(rows[0]) : null;
  }

  async findById(id: string): Promise<User | null> {
    const query = `
      SELECT id, name, email, password_hash, role, created_at, updated_at
      FROM users
      WHERE id = $1;
    `;
    const { rows } = await this.pool.query<UserRow>(query, [id]);
    return rows[0] ? mapUserRow(rows[0]) : null;
  }
}
