import { Pool } from 'pg';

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
