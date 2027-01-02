import pg from 'pg';
import { env } from './env.js';

const { Pool } = pg;

// Return PostgreSQL NUMERIC values as floats safely for JSON API responses
pg.types.setTypeParser(1700, (value) => (value === null ? null : Number.parseFloat(value)));

export const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: (env.pgSsl || env.isProduction) ? { rejectUnauthorized: false } : false,
  max: 15,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

pool.on('error', (err) => {
  console.error('[db] Unexpected idle client error:', err.message);
});

export const query = (text, params = []) => pool.query(text, params);

export const checkConnection = async () => {
  const result = await pool.query('SELECT NOW() AS server_time');
  return result.rows[0];
};

export const closePool = () => pool.end();
