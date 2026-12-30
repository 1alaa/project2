import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { pool, closePool } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { replaceDemoData } from '../src/services/demoData.service.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const schemaOnly = process.argv.includes('--schema-only');

async function applySchema(client) {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = await fs.readFile(schemaPath, 'utf8');
  await client.query(sql);
  console.log('[db:init] Schema applied successfully.');
}

async function seedDatabase(client) {
  const adminPasswordHash = await bcrypt.hash(env.seed.adminPassword, 12);
  const demoPasswordHash = await bcrypt.hash(env.seed.demoPassword, 12);

  await client.query('BEGIN');
  try {
    // 1. Seed admin owner (idempotent by phone_number)
    await client.query(
      `INSERT INTO users (full_name, phone_number, email, password_hash, role)
       VALUES ($1, $2, $3, $4, 'admin')
       ON CONFLICT (phone_number) DO NOTHING`,
      [env.seed.adminName, env.seed.adminPhone, env.seed.adminEmail, adminPasswordHash]
    );

    const counts = await replaceDemoData(client, demoPasswordHash);

    await client.query('COMMIT');
    console.log('[db:init] Demo data seeded successfully.');
    console.log(
      `[db:init] Replaced ${counts.removed_subscribers} tagged demo subscribers with ${counts.subscribers} metered subscribers and ${counts.bills} bills.`
    );
    console.log(`[db:init] Admin login: ${env.seed.adminEmail} / ${env.seed.adminPhone}`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
}

async function run() {
  const client = await pool.connect();
  try {
    await applySchema(client);
    if (!schemaOnly) {
      await seedDatabase(client);
    }
  } finally {
    client.release();
    await closePool();
  }
}

run().catch((err) => {
  console.error('[db:init] Failed:', err.message);
  process.exit(1);
});
