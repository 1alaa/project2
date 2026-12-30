import bcrypt from 'bcryptjs';
import { pool, query } from '../config/db.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { replaceDemoData } from '../services/demoData.service.js';

function getCurrentMonth() {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

export const getSummary = asyncHandler(async (req, res) => {
  const selectedMonth = req.query.month || getCurrentMonth();

  const [
    totalsResult,
    monthResult,
    subscribersResult,
    trendResult,
    recentBillsResult,
  ] = await Promise.all([
    query(`
      SELECT
        COALESCE(SUM(paid_amount), 0) AS total_revenue,
        COALESCE(SUM(amount_due - paid_amount), 0) AS total_unpaid_amount,
        COUNT(*) FILTER (WHERE payment_status IN ('unpaid', 'partial'))::int AS unpaid_bills_count,
        COUNT(*) FILTER (WHERE payment_status = 'paid')::int AS paid_bills_count
      FROM bills
    `),
    query(
      `SELECT
        COALESCE(SUM(paid_amount), 0) AS month_revenue,
        COALESCE(SUM(amount_due - paid_amount), 0) AS month_unpaid_amount,
        COALESCE(SUM(amount_due), 0) AS month_expected_revenue,
        COALESCE(SUM(kwh_consumed), 0) AS month_kwh_consumed,
        COUNT(*) FILTER (WHERE payment_status IN ('unpaid', 'partial'))::int AS month_unpaid_count,
        COUNT(*)::int AS month_total_bills
      FROM bills
      WHERE billing_month = $1`,
      [selectedMonth]
    ),
    query(`
      SELECT
        (SELECT COUNT(*)::int FROM users WHERE role = 'subscriber') AS total_subscribers,
        COUNT(*) FILTER (WHERE status = 'active')::int AS active_subscriptions,
        COUNT(*) FILTER (WHERE status = 'suspended')::int AS suspended_subscriptions,
        COALESCE(
          SUM(
            CASE
              WHEN status = 'active'
              THEN CAST(REGEXP_REPLACE(ampere_plan, '[^0-9]', '', 'g') AS INTEGER)
              ELSE 0
            END
          ),
          0
        )::int AS total_active_amperes
      FROM subscriptions
    `),
    query(`
      SELECT
        billing_month,
        COALESCE(SUM(paid_amount), 0) AS collected,
        COALESCE(SUM(amount_due - paid_amount), 0) AS unpaid
      FROM bills
      GROUP BY billing_month
      ORDER BY billing_month DESC
      LIMIT 6
    `),
    query(`
      SELECT
        b.id,
        b.subscription_id,
        b.billing_month,
        b.amount_due,
        b.payment_status,
        b.paid_at,
        b.created_at,
        s.ampere_plan,
        u.id AS subscriber_id,
        u.full_name AS subscriber_name,
        u.phone_number AS subscriber_phone
      FROM bills b
      JOIN subscriptions s ON s.id = b.subscription_id
      JOIN users u ON u.id = s.subscriber_id
      ORDER BY b.created_at DESC, b.id DESC
      LIMIT 8
    `),
  ]);

  const totals = totalsResult.rows[0];
  const monthStats = monthResult.rows[0];
  const subsStats = subscribersResult.rows[0];

  res.status(200).json({
    selected_month: selectedMonth,
    metrics: {
      total_revenue: totals.total_revenue,
      total_unpaid_amount: totals.total_unpaid_amount,
      unpaid_bills_count: totals.unpaid_bills_count,
      paid_bills_count: totals.paid_bills_count,
      month_revenue: monthStats.month_revenue,
      month_unpaid_amount: monthStats.month_unpaid_amount,
      month_collected: monthStats.month_revenue,
      month_pending_amount: monthStats.month_unpaid_amount,
      month_expected_revenue: monthStats.month_expected_revenue,
      month_kwh_consumed: monthStats.month_kwh_consumed,
      month_unpaid_count: monthStats.month_unpaid_count,
      month_total_bills: monthStats.month_total_bills,
      total_subscribers: subsStats.total_subscribers,
      active_subscribers: subsStats.active_subscriptions,
      suspended_subscriptions: subsStats.suspended_subscriptions,
      total_active_amperes: subsStats.total_active_amperes,
    },
    monthly_trend: trendResult.rows.reverse(),
    recent_bills: recentBillsResult.rows,
  });
});

export const listNotifications = asyncHandler(async (req, res) => {
  const { page, limit, event_type, status } = req.query;
  const offset = (page - 1) * limit;
  const conditions = [];
  const params = [];

  if (event_type) {
    params.push(event_type);
    conditions.push(`n.event_type = $${params.length}`);
  }
  if (status) {
    params.push(status);
    conditions.push(`n.status = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countResult, rowsResult] = await Promise.all([
    query(`SELECT COUNT(*)::int AS total FROM notification_logs n ${whereClause}`, params),
    query(
      `SELECT
        n.id,
        n.user_id,
        n.bill_id,
        n.channel,
        n.event_type,
        n.recipient,
        n.status,
        n.payload,
        n.created_at,
        u.full_name AS user_name
       FROM notification_logs n
       JOIN users u ON u.id = n.user_id
       ${whereClause}
       ORDER BY n.created_at DESC, n.id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
  ]);

  res.status(200).json({
    data: rowsResult.rows,
    pagination: {
      page,
      limit,
      total: countResult.rows[0].total,
      total_pages: Math.ceil(countResult.rows[0].total / limit) || 1,
    },
  });
});

export const resetDemoData = asyncHandler(async (_req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const demoPasswordHash = await bcrypt.hash(env.seed.demoPassword, 12);
    const result = await replaceDemoData(client, demoPasswordHash);
    await client.query('COMMIT');
    res.status(200).json({ message: 'Demo data reset successfully.', ...result });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});
