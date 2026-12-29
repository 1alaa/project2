import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import { pool, closePool } from '../src/config/db.js';
import { env } from '../src/config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const schemaOnly = process.argv.includes('--schema-only');

const DEMO_SUBSCRIBERS = [
  {
    full_name: 'Karim Haddad',
    phone_number: '+96170100101',
    email: 'karim.haddad@example.com',
    ampere_plan: '10A',
    monthly_fee: 65.0,
    start_date: '2026-06-01',
    status: 'active',
  },
  {
    full_name: 'Nadia Khoury',
    phone_number: '+96170100102',
    email: 'nadia.khoury@example.com',
    ampere_plan: '15A',
    monthly_fee: 95.0,
    start_date: '2026-05-15',
    status: 'active',
  },
  {
    full_name: 'Tarek Mansour',
    phone_number: '+96170100103',
    email: 'tarek.mansour@example.com',
    ampere_plan: '5A',
    monthly_fee: 35.0,
    start_date: '2026-07-01',
    status: 'active',
  },
  {
    full_name: 'Lina Farah',
    phone_number: '+96170100104',
    email: 'lina.farah@example.com',
    ampere_plan: '20A',
    monthly_fee: 125.0,
    start_date: '2026-04-01',
    status: 'active',
  },
  {
    full_name: 'Rami Nassar',
    phone_number: '+96170100105',
    email: 'rami.nassar@example.com',
    ampere_plan: '10A',
    monthly_fee: 65.0,
    start_date: '2026-08-01',
    status: 'active',
  },
  {
    full_name: 'Maya Salameh',
    phone_number: '+96170100106',
    email: null,
    ampere_plan: '5A',
    monthly_fee: 35.0,
    start_date: '2026-03-10',
    status: 'suspended',
  },
  {
    full_name: 'Omar Daher',
    phone_number: '+96170100107',
    email: 'omar.daher@example.com',
    ampere_plan: '30A',
    monthly_fee: 180.0,
    start_date: '2026-06-12',
    status: 'active',
  },
];

function getRecentMonths(count) {
  const months = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const year = d.getUTCFullYear();
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    months.push(`${year}-${month}`);
  }
  return months;
}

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

    // 2. Seed subscribers, subscriptions, and 4 months of realistic bills
    const recentMonths = getRecentMonths(4);

    for (let idx = 0; idx < DEMO_SUBSCRIBERS.length; idx += 1) {
      const sub = DEMO_SUBSCRIBERS[idx];

      const userInsert = await client.query(
        `INSERT INTO users (full_name, phone_number, email, password_hash, role)
         VALUES ($1, $2, $3, $4, 'subscriber')
         ON CONFLICT (phone_number) DO NOTHING
         RETURNING id`,
        [sub.full_name, sub.phone_number, sub.email, demoPasswordHash]
      );

      let userId = userInsert.rows[0]?.id;
      if (!userId) {
        const existingUser = await client.query(
          'SELECT id FROM users WHERE phone_number = $1',
          [sub.phone_number]
        );
        userId = existingUser.rows[0]?.id;
      }

      if (!userId) continue;

      // Ensure user has at least one subscription
      const existingSub = await client.query(
        'SELECT id FROM subscriptions WHERE subscriber_id = $1 ORDER BY id DESC LIMIT 1',
        [userId]
      );

      let subscriptionId = existingSub.rows[0]?.id;
      if (!subscriptionId) {
        const subInsert = await client.query(
          `INSERT INTO subscriptions (subscriber_id, ampere_plan, monthly_fee, start_date, status)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id`,
          [userId, sub.ampere_plan, sub.monthly_fee, sub.start_date, sub.status]
        );
        subscriptionId = subInsert.rows[0].id;
      }

      // Generate sample bills for the last 4 months
      for (let mIdx = 0; mIdx < recentMonths.length; mIdx += 1) {
        const billingMonth = recentMonths[mIdx];
        const isCurrentMonth = mIdx === recentMonths.length - 1;
        const isPrevMonth = mIdx === recentMonths.length - 2;

        // Skip current month bill for suspended subscriber
        if (sub.status === 'suspended' && isCurrentMonth) continue;

        const shouldBeUnpaid =
          (isCurrentMonth && idx % 2 === 0) ||
          (isPrevMonth && (idx === 1 || idx === 5));

        const paymentStatus = shouldBeUnpaid ? 'unpaid' : 'paid';
        const paidAt = paymentStatus === 'paid'
          ? new Date(`${billingMonth}-10T11:30:00.000Z`).toISOString()
          : null;

        const billResult = await client.query(
          `INSERT INTO bills (subscription_id, billing_month, amount_due, payment_status, paid_at)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (subscription_id, billing_month) DO NOTHING
           RETURNING id`,
          [subscriptionId, billingMonth, sub.monthly_fee, paymentStatus, paidAt]
        );

        const createdBillId = billResult.rows[0]?.id;
        if (createdBillId && isCurrentMonth) {
          await client.query(
            `INSERT INTO notification_logs (user_id, bill_id, channel, event_type, recipient, status, payload)
             VALUES ($1, $2, $3, $4, $5, 'mocked', $6::jsonb)`,
            [
              userId,
              createdBillId,
              sub.email ? 'email' : 'sms',
              paymentStatus === 'paid' ? 'bill_paid' : 'bill_generated',
              sub.email || sub.phone_number,
              JSON.stringify({
                billing_month: billingMonth,
                amount_due: sub.monthly_fee,
                note: 'Seeded demo notification',
              }),
            ]
          );
        }
      }
    }

    await client.query('COMMIT');
    console.log('[db:init] Demo data seeded successfully.');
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
