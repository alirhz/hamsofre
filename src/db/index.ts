import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

export const createPool = () => {
  if (process.env.DATABASE_URL) {
    const useSsl = !/localhost|127\.0\.0\.1/i.test(process.env.DATABASE_URL);
    return new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
      connectionTimeoutMillis: 15000,
      max: process.env.VERCEL === "1" ? 1 : 10,
      idleTimeoutMillis: 10000,
    });
  }

  return new Pool({
    host: process.env.SQL_HOST,
    user: process.env.SQL_USER,
    password: process.env.SQL_PASSWORD,
    database: process.env.SQL_DB_NAME,
    connectionTimeoutMillis: 15000,
    max: process.env.VERCEL === "1" ? 1 : 10,
    idleTimeoutMillis: 10000,
  });
};

export const pool = createPool();

pool.on('error', (err) => {
  console.error('Unexpected error on idle SQL pool client:', err);
});

export const db = drizzle(pool, { schema });
export * as dbSchema from './schema.ts';
