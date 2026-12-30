import bcrypt from 'bcryptjs';
import { BCRYPT_SALT_ROUNDS, ROLES } from '../config/constants.js';
import { pool, query } from '../config/db.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listSubscribers = asyncHandler(async (req, res) => {
  const { page, limit, search, status, ampere_plan, billing_type } = req.query;
  const offset = (page - 1) * limit;
  const conditions = [`u.role = 'subscriber'`];
  const params = [];

  if (search) {
    params.push(`%${search}%`);
    conditions.push(
      `(u.full_name ILIKE $${params.length} OR u.phone_number ILIKE $${params.length} OR COALESCE(u.email, '') ILIKE $${params.length} OR COALESCE(s.meter_number, '') ILIKE $${params.length})`
    );
  }
  if (status === 'none') {
    conditions.push(`s.id IS NULL`);
  } else if (status) {
    params.push(status);
    conditions.push(`s.status = $${params.length}`);
  }
  if (ampere_plan) {
    params.push(ampere_plan);
    conditions.push(`s.ampere_plan = $${params.length}`);
  }
  if (billing_type) {
    params.push(billing_type);
    conditions.push(`s.billing_type = $${params.length}`);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const baseFrom = `
    FROM users u
    LEFT JOIN LATERAL (
      SELECT id, ampere_plan, monthly_fee, billing_type, phase_type, meter_number,
             meter_max_value, last_meter_reading, previous_balance, last_updated_date,
             kwh_rate_override, is_mountain_zone, note,
             start_date, status
      FROM subscriptions
      WHERE subscriber_id = u.id
      ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, id DESC
      LIMIT 1
    ) s ON TRUE
  `;

  const [countResult, dataResult] = await Promise.all([
    query(`SELECT COUNT(*)::int AS total ${baseFrom} ${whereClause}`, params),
    query(
      `SELECT
        u.id,
        u.full_name,
        u.phone_number,
        u.email,
        u.role,
        u.created_at,
        s.id AS subscription_id,
        s.ampere_plan,
        s.monthly_fee,
        s.billing_type,
        s.phase_type,
        s.meter_number,
        s.meter_max_value,
        s.last_meter_reading,
        s.previous_balance,
        s.last_updated_date,
        s.kwh_rate_override,
        s.is_mountain_zone,
        s.note,
        s.start_date,
        s.status AS subscription_status,
        COALESCE((
          SELECT SUM(b.amount_due - b.paid_amount)
          FROM bills b
          JOIN subscriptions sb ON sb.id = b.subscription_id
          WHERE sb.subscriber_id = u.id AND b.payment_status IN ('unpaid', 'partial')
        ), 0) AS unpaid_balance,
        COALESCE((
          SELECT COUNT(*)::int
          FROM bills b
          JOIN subscriptions sb ON sb.id = b.subscription_id
          WHERE sb.subscriber_id = u.id AND b.payment_status IN ('unpaid', 'partial')
        ), 0) AS unpaid_bills_count
      ${baseFrom}
      ${whereClause}
      ORDER BY u.created_at DESC, u.id DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
  ]);

  res.status(200).json({
    data: dataResult.rows,
    pagination: {
      page,
      limit,
      total: countResult.rows[0].total,
      total_pages: Math.ceil(countResult.rows[0].total / limit) || 1,
    },
  });
});

export const getSubscriberById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const userResult = await query(
    `SELECT id, full_name, phone_number, email, role, created_at
     FROM users
     WHERE id = $1 AND role = 'subscriber'`,
    [id]
  );

  if (userResult.rowCount === 0) {
    throw ApiError.notFound('Subscriber not found.');
  }

  const [subscriptionsResult, billsResult] = await Promise.all([
    query(
      `SELECT id, subscriber_id, ampere_plan, monthly_fee, billing_type, phase_type,
              meter_number, meter_max_value, last_meter_reading, previous_balance,
              last_updated_date, kwh_rate_override,
              is_mountain_zone, note, start_date, status, created_at
       FROM subscriptions
       WHERE subscriber_id = $1
       ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, id DESC`,
      [id]
    ),
    query(
      `SELECT
        b.id,
        b.subscription_id,
        b.billing_month,
        b.billing_type,
        b.previous_reading,
        b.current_reading,
        b.kwh_consumed,
        b.kwh_rate_applied,
        b.consumption_cost_applied,
        b.base_fee_applied,
        b.arrears_applied,
        b.paid_amount,
        GREATEST(b.amount_due - b.paid_amount, 0) AS remaining_amount,
        b.meter_number_applied,
        b.reading_type,
        b.is_anomaly,
        b.notes,
        b.amount_due,
        b.payment_status,
        b.paid_at,
        b.created_at,
        s.ampere_plan,
        COALESCE(b.meter_number_applied, s.meter_number) AS meter_number
       FROM bills b
       JOIN subscriptions s ON s.id = b.subscription_id
       WHERE s.subscriber_id = $1
       ORDER BY b.billing_month DESC, b.id DESC`,
      [id]
    ),
  ]);

  res.status(200).json({
    subscriber: userResult.rows[0],
    subscriptions: subscriptionsResult.rows,
    bills: billsResult.rows,
  });
});

export const createSubscriber = asyncHandler(async (req, res) => {
  const { full_name, phone_number, email, password, subscription } = req.body;
  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const userResult = await client.query(
      `INSERT INTO users (full_name, phone_number, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, full_name, phone_number, email, role, created_at`,
      [full_name, phone_number, email || null, passwordHash, ROLES.SUBSCRIBER]
    );
    const subscriber = userResult.rows[0];

    let createdSubscription = null;
    if (subscription) {
      const subResult = await client.query(
        `INSERT INTO subscriptions (
           subscriber_id, ampere_plan, monthly_fee, billing_type, phase_type,
           meter_number, meter_max_value, last_meter_reading, previous_balance, kwh_rate_override,
           is_mountain_zone, start_date, status, note
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, COALESCE($12::date, CURRENT_DATE), $13, $14)
         RETURNING id, subscriber_id, ampere_plan, monthly_fee, billing_type, phase_type,
                   meter_number, meter_max_value, last_meter_reading, previous_balance,
                   last_updated_date, kwh_rate_override, note,
                   is_mountain_zone, start_date, status, created_at`,
        [
          subscriber.id,
          subscription.ampere_plan ?? null,
          subscription.monthly_fee,
          subscription.billing_type || 'fixed',
          subscription.phase_type || 'single',
          subscription.meter_number || null,
          subscription.meter_max_value ?? 99999,
          subscription.last_meter_reading ?? 0,
          subscription.previous_balance ?? 0,
          subscription.kwh_rate_override ?? null,
          Boolean(subscription.is_mountain_zone),
          subscription.start_date || null,
          subscription.status || 'active',
          subscription.note ?? null,
        ]
      );
      createdSubscription = subResult.rows[0];
    }

    await client.query('COMMIT');

    res.status(201).json({
      subscriber,
      subscription: createdSubscription,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});

export const updateSubscriber = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = [];
  const params = [];

  if (req.body.full_name !== undefined) {
    params.push(req.body.full_name);
    updates.push(`full_name = $${params.length}`);
  }
  if (req.body.phone_number !== undefined) {
    params.push(req.body.phone_number);
    updates.push(`phone_number = $${params.length}`);
  }
  if (req.body.email !== undefined) {
    params.push(req.body.email || null);
    updates.push(`email = $${params.length}`);
  }
  if (req.body.password !== undefined) {
    const hash = await bcrypt.hash(req.body.password, BCRYPT_SALT_ROUNDS);
    params.push(hash);
    updates.push(`password_hash = $${params.length}`);
  }

  params.push(id);
  const result = await query(
    `UPDATE users
     SET ${updates.join(', ')}
     WHERE id = $${params.length} AND role = 'subscriber'
     RETURNING id, full_name, phone_number, email, role, created_at`,
    params
  );

  if (result.rowCount === 0) {
    throw ApiError.notFound('Subscriber not found.');
  }

  res.status(200).json({ subscriber: result.rows[0] });
});

export const deleteSubscriber = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (Number(id) === req.user.id) {
    throw ApiError.badRequest('You cannot delete your own account.');
  }

  const result = await query(
    `DELETE FROM users
     WHERE id = $1 AND role = 'subscriber'
     RETURNING id, full_name`,
    [id]
  );

  if (result.rowCount === 0) {
    throw ApiError.notFound('Subscriber not found.');
  }

  res.status(200).json({
    message: 'Subscriber deleted successfully.',
    deleted: result.rows[0],
  });
});
