import { Pool, PoolClient } from 'pg';
import { ServiceUnavailableError } from '../domain/errors/AppError';
import { ITransactionManager } from '../services/interfaces/ITransactionManager';

/**
 * Creates a configured PostgreSQL connection pool.
 */
export function createPool(connectionString: string): Pool {
  return new Pool({
    connectionString,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
}

/**
 * Coordinates PostgreSQL ACID transactions under READ COMMITTED isolation
 * with explicit lock and statement timeouts to fail fast on unexpected contention.
 */
export class PgTransactionManager implements ITransactionManager {
  constructor(private readonly pool: Pool) {}

  async runInTransaction<T>(
    work: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      await client.query("SET LOCAL lock_timeout = '5000ms'");
      await client.query("SET LOCAL statement_timeout = '10000ms'");

      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      const pgError = error as { code?: string };
      if (pgError.code === '55P03' || pgError.code === '40P01') {
        throw new ServiceUnavailableError(
          'Resource is temporarily busy; please retry',
        );
      }
      throw error;
    } finally {
      client.release();
    }
  }
}
