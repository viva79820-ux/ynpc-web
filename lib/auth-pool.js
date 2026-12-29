import { Pool } from 'pg';

let pool;

export function getAuthPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL is not set');
    }
    pool = new Pool({
      connectionString,
      max: 1,
      idleTimeoutMillis: 5000,
    });
  }
  return pool;
}
