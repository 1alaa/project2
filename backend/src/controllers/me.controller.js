import { query } from '../config/db.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getMySubscription = asyncHandler(async (req, res) => {
  const [subResult, summaryResult] = await Promise.all([
    query(
      `SELECT id, subscriber_id, ampere_plan, monthly_fee, billing_type, phase_type,
              meter_number, meter_max_value, last_meter_reading, previous_balance,
              last_updated_date, kwh_rate_override,
              is_mountain_zone, note, start_date, status, created_at
       FROM subscriptions
       WHERE subscriber_id = $1
       ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, id DESC
       LIMIT 1`,
      [req.user.id]
    ),
    query(
      `SELECT
        COALESCE(SUM(b.amount_due - b.paid_amount), 0) AS balance_due,
        COALESCE(SUM(b.paid_amount), 0) AS total_paid,
        COUNT(*) FILTER (WHERE b.payment_status IN ('unpaid', 'partial'))::int AS unpaid_bills_count,
        COUNT(*)::int AS total_bills_count
       FROM bills b
       JOIN subscriptions s ON s.id = b.subscription_id
       WHERE s.subscriber_id = $1`,
      [req.user.id]
    ),
  ]);

  res.status(200).json({
    user: req.user,
    subscription: subResult.rows[0] || null,
    summary: summaryResult.rows[0],
  });
});

export const getMyBills = asyncHandler(async (req, res) => {
  const { page, limit, payment_status, year } = req.query;
  const offset = (page - 1) * limit;
  const conditions = [`s.subscriber_id = $1`];
  const params = [req.user.id];

  if (payment_status) {
    params.push(payment_status);
    conditions.push(`b.payment_status = $${params.length}`);
  }
  if (year) {
    params.push(`${year}-%`);
    conditions.push(`b.billing_month LIKE $${params.length}`);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const [countResult, dataResult] = await Promise.all([
    query(
      `SELECT COUNT(*)::int AS total
       FROM bills b
       JOIN subscriptions s ON s.id = b.subscription_id
       ${whereClause}`,
      params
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
        COALESCE(b.meter_number_applied, s.meter_number) AS meter_number,
        s.monthly_fee
       FROM bills b
       JOIN subscriptions s ON s.id = b.subscription_id
       ${whereClause}
       ORDER BY b.billing_month DESC, b.id DESC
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

export const getMyBillById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const result = await query(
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
      COALESCE(b.meter_number_applied, s.meter_number) AS meter_number,
      s.phase_type,
      s.monthly_fee,
      s.start_date,
      u.id AS subscriber_id,
      u.full_name AS subscriber_name,
      u.phone_number AS subscriber_phone,
      u.email AS subscriber_email
     FROM bills b
     JOIN subscriptions s ON s.id = b.subscription_id
     JOIN users u ON u.id = s.subscriber_id
     WHERE b.id = $1 AND s.subscriber_id = $2`,
    [id, req.user.id]
  );

  if (result.rowCount === 0) {
    throw ApiError.notFound('Bill not found.');
  }

  res.status(200).json({ bill: result.rows[0] });
});
