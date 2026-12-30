import { query } from '../config/db.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const SUBSCRIPTION_RETURNING = `
  id, subscriber_id, ampere_plan, monthly_fee, billing_type, phase_type,
  meter_number, meter_max_value, last_meter_reading, kwh_rate_override,
  previous_balance, last_updated_date, is_mountain_zone, note, start_date, status, created_at
`;

export const listSubscriptions = asyncHandler(async (req, res) => {
  const { page, limit, status, ampere_plan, billing_type, search } = req.query;
  const offset = (page - 1) * limit;
  const conditions = [];
  const params = [];

  if (status) {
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
  if (search) {
    params.push(`%${search}%`);
    conditions.push(
      `(u.full_name ILIKE $${params.length} OR u.phone_number ILIKE $${params.length} OR COALESCE(s.meter_number, '') ILIKE $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countResult, dataResult] = await Promise.all([
    query(
      `SELECT COUNT(*)::int AS total
       FROM subscriptions s
       JOIN users u ON u.id = s.subscriber_id
       ${whereClause}`,
      params
    ),
    query(
      `SELECT
        s.id,
        s.subscriber_id,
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
        s.status,
        s.created_at,
        u.full_name AS subscriber_name,
        u.phone_number AS subscriber_phone,
        u.email AS subscriber_email
       FROM subscriptions s
       JOIN users u ON u.id = s.subscriber_id
       ${whereClause}
       ORDER BY CASE WHEN s.status = 'active' THEN 0 ELSE 1 END, s.id DESC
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

export const createSubscription = asyncHandler(async (req, res) => {
  const {
    subscriber_id,
    ampere_plan,
    monthly_fee,
    billing_type,
    phase_type,
    meter_number,
    meter_max_value,
    last_meter_reading,
    previous_balance,
    kwh_rate_override,
    is_mountain_zone,
    note,
    start_date,
    status,
  } = req.body;

  const userCheck = await query(
    `SELECT id FROM users WHERE id = $1 AND role = 'subscriber'`,
    [subscriber_id]
  );
  if (userCheck.rowCount === 0) {
    throw ApiError.notFound('Subscriber not found.');
  }

  const result = await query(
    `INSERT INTO subscriptions (
       subscriber_id, ampere_plan, monthly_fee, billing_type, phase_type,
       meter_number, meter_max_value, last_meter_reading, kwh_rate_override,
       previous_balance, is_mountain_zone, start_date, status, note
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, COALESCE($12::date, CURRENT_DATE), $13, $14)
     RETURNING ${SUBSCRIPTION_RETURNING}`,
    [
      subscriber_id,
      ampere_plan ?? null,
      monthly_fee,
      billing_type || 'fixed',
      phase_type || 'single',
      meter_number || null,
      meter_max_value ?? 99999,
      last_meter_reading ?? 0,
      kwh_rate_override ?? null,
      previous_balance ?? 0,
      Boolean(is_mountain_zone),
      start_date || null,
      status || 'active',
      note ?? null,
    ]
  );

  res.status(201).json({ subscription: result.rows[0] });
});

export const updateSubscription = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = [];
  const params = [];

  const fields = [
    'ampere_plan',
    'monthly_fee',
    'billing_type',
    'phase_type',
    'meter_number',
    'meter_max_value',
    'last_meter_reading',
    'previous_balance',
    'kwh_rate_override',
    'is_mountain_zone',
    'note',
    'status',
  ];

  for (const field of fields) {
    if (req.body[field] !== undefined) {
      params.push(req.body[field]);
      updates.push(`${field} = $${params.length}`);
    }
  }
  if (req.body.start_date !== undefined) {
    params.push(req.body.start_date);
    updates.push(`start_date = $${params.length}::date`);
  }

  params.push(id);
  const result = await query(
    `UPDATE subscriptions
     SET ${updates.join(', ')}
     WHERE id = $${params.length}
     RETURNING ${SUBSCRIPTION_RETURNING}`,
    params
  );

  if (result.rowCount === 0) {
    throw ApiError.notFound('Subscription not found.');
  }

  res.status(200).json({ subscription: result.rows[0] });
});

export const deleteSubscription = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const result = await query(
    `DELETE FROM subscriptions WHERE id = $1 RETURNING id`,
    [id]
  );

  if (result.rowCount === 0) {
    throw ApiError.notFound('Subscription not found.');
  }

  res.status(200).json({
    message: 'Subscription deleted successfully.',
    deleted: result.rows[0],
  });
});
