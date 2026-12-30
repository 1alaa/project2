import { pool, query } from '../config/db.js';
import { sendBillNotification } from '../services/notification.service.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { calculateMeterBillAmount, resolveFixedAmpFee } from '../utils/pricing.js';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const round4 = (n) => Math.round((Number(n) + Number.EPSILON) * 10000) / 10000;

function resolveEffectiveRate(sub, tariff, readingOverride = null, globalRate = null) {
  if (readingOverride !== null && readingOverride !== undefined) {
    return { rate: round4(readingOverride), source: 'reading_override' };
  }
  if (sub.kwh_rate_override !== null && sub.kwh_rate_override !== undefined) {
    return { rate: round4(sub.kwh_rate_override), source: 'subscriber_override' };
  }
  if (!tariff) {
    if (globalRate !== null && globalRate !== undefined) {
      return { rate: round4(globalRate), source: 'global_default' };
    }
    return { rate: null, source: 'missing_tariff' };
  }
  const baseRate = Number(tariff.kwh_rate);
  if (sub.is_mountain_zone) {
    const pct = Number(tariff.mountain_surcharge_pct || 0);
    return { rate: round4(baseRate * (1 + pct / 100)), source: 'mountain_zone' };
  }
  return { rate: round4(baseRate), source: 'monthly_tariff' };
}

export const listBills = asyncHandler(async (req, res) => {
  const { page, limit, month, payment_status, billing_type, subscriber_id, search } = req.query;
  const offset = (page - 1) * limit;
  const conditions = [];
  const params = [];

  if (month) {
    params.push(month);
    conditions.push(`b.billing_month = $${params.length}`);
  }
  if (payment_status) {
    params.push(payment_status);
    conditions.push(`b.payment_status = $${params.length}`);
  }
  if (billing_type) {
    params.push(billing_type);
    conditions.push(`b.billing_type = $${params.length}`);
  }
  if (subscriber_id) {
    params.push(subscriber_id);
    conditions.push(`u.id = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    conditions.push(
      `(u.full_name ILIKE $${params.length} OR u.phone_number ILIKE $${params.length} OR b.billing_month ILIKE $${params.length} OR COALESCE(s.meter_number, '') ILIKE $${params.length})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countResult, dataResult] = await Promise.all([
    query(
      `SELECT COUNT(*)::int AS total
       FROM bills b
       JOIN subscriptions s ON s.id = b.subscription_id
       JOIN users u ON u.id = s.subscriber_id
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
        b.reading_type,
        b.is_anomaly,
        b.notes,
        b.amount_due,
        b.payment_status,
        b.paid_at,
        b.created_at,
        s.ampere_plan,
        s.phase_type,
        COALESCE(b.meter_number_applied, s.meter_number) AS meter_number,
        s.monthly_fee,
        s.is_mountain_zone,
        s.status AS subscription_status,
        u.id AS subscriber_id,
        u.full_name AS subscriber_name,
        u.phone_number AS subscriber_phone,
        u.email AS subscriber_email
       FROM bills b
       JOIN subscriptions s ON s.id = b.subscription_id
       JOIN users u ON u.id = s.subscriber_id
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

export const getBillById = asyncHandler(async (req, res) => {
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
      b.reading_type,
      b.is_anomaly,
      b.notes,
      b.amount_due,
      b.payment_status,
      b.paid_at,
      b.created_at,
      s.ampere_plan,
      s.phase_type,
      COALESCE(b.meter_number_applied, s.meter_number) AS meter_number,
      s.monthly_fee,
      s.is_mountain_zone,
      s.start_date,
      s.status AS subscription_status,
      u.id AS subscriber_id,
      u.full_name AS subscriber_name,
      u.phone_number AS subscriber_phone,
      u.email AS subscriber_email
     FROM bills b
     JOIN subscriptions s ON s.id = b.subscription_id
     JOIN users u ON u.id = s.subscriber_id
     WHERE b.id = $1`,
    [id]
  );

  if (result.rowCount === 0) {
    throw ApiError.notFound('Bill not found.');
  }

  res.status(200).json({ bill: result.rows[0] });
});

export const createBill = asyncHandler(async (req, res) => {
  const { subscription_id, billing_month, amount_due, notes } = req.body;

  const subResult = await query(
    `SELECT
      s.id,
      s.ampere_plan,
      s.billing_type,
      s.monthly_fee,
      s.subscriber_id,
      u.full_name,
      u.email,
      u.phone_number
     FROM subscriptions s
     JOIN users u ON u.id = s.subscriber_id
     WHERE s.id = $1`,
    [subscription_id]
  );

  if (subResult.rowCount === 0) {
    throw ApiError.notFound('Subscription not found.');
  }

  const sub = subResult.rows[0];
  const finalAmount = amount_due !== undefined ? amount_due : sub.monthly_fee;

  const insertResult = await query(
    `INSERT INTO bills (
       subscription_id, billing_month, billing_type, base_fee_applied,
       amount_due, notes, payment_status, paid_at
     )
     VALUES ($1, $2, $3, $4, $5, $6, 'unpaid', NULL)
     RETURNING id, subscription_id, billing_month, billing_type, base_fee_applied,
               amount_due, notes, payment_status, paid_at, created_at`,
    [subscription_id, billing_month, sub.billing_type || 'fixed', finalAmount, finalAmount, notes || null]
  );

  const bill = insertResult.rows[0];

  void sendBillNotification({
    userId: sub.subscriber_id,
    billId: bill.id,
    fullName: sub.full_name,
    email: sub.email,
    phoneNumber: sub.phone_number,
    amperePlan: sub.ampere_plan,
    billingMonth: bill.billing_month,
    amountDue: bill.amount_due,
    eventType: 'bill_generated',
  });

  res.status(201).json({
    bill: {
      ...bill,
      ampere_plan: sub.ampere_plan,
      subscriber_id: sub.subscriber_id,
      subscriber_name: sub.full_name,
      subscriber_phone: sub.phone_number,
    },
  });
});

/**
 * Bulk generates unpaid bills ONLY for active FIXED-AMPERE subscriptions.
 * Metered subscriptions are billed through POST /api/bills/meter-readings.
 */
export const generateMonthlyBills = asyncHandler(async (req, res) => {
  const { billing_month } = req.body;
  const client = await pool.connect();

  let createdRows = [];
  let activeFixedCount = 0;

  try {
    await client.query('BEGIN');

    const countRes = await client.query(
      `SELECT COUNT(*)::int AS total
       FROM subscriptions
       WHERE status = 'active' AND billing_type = 'fixed'`
    );
    activeFixedCount = countRes.rows[0].total;

    const insertRes = await client.query(
      `WITH inserted AS (
         INSERT INTO bills (
           subscription_id, billing_month, billing_type, base_fee_applied,
           amount_due, payment_status, paid_at
         )
         SELECT s.id, $1, 'fixed', s.monthly_fee, s.monthly_fee, 'unpaid', NULL
         FROM subscriptions s
         WHERE s.status = 'active' AND s.billing_type = 'fixed'
         ON CONFLICT (subscription_id, billing_month) DO NOTHING
         RETURNING id, subscription_id, billing_month, billing_type, amount_due, payment_status, paid_at, created_at
       )
       SELECT
         i.*,
         s.ampere_plan,
         s.subscriber_id,
         u.full_name AS subscriber_name,
         u.email AS subscriber_email,
         u.phone_number AS subscriber_phone
       FROM inserted i
       JOIN subscriptions s ON s.id = i.subscription_id
       JOIN users u ON u.id = s.subscriber_id
       ORDER BY i.id ASC`,
      [billing_month]
    );

    createdRows = insertRes.rows;
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  if (createdRows.length > 0) {
    Promise.allSettled(
      createdRows.map((bill) =>
        sendBillNotification({
          userId: bill.subscriber_id,
          billId: bill.id,
          fullName: bill.subscriber_name,
          email: bill.subscriber_email,
          phoneNumber: bill.subscriber_phone,
          amperePlan: bill.ampere_plan,
          billingMonth: bill.billing_month,
          amountDue: bill.amount_due,
          eventType: 'bill_generated',
        })
      )
    );
  }

  const createdCount = createdRows.length;
  const skippedCount = Math.max(0, activeFixedCount - createdCount);

  res.status(201).json({
    billing_month,
    active_subscriptions: activeFixedCount,
    created_count: createdCount,
    skipped_count: skippedCount,
    bills: createdRows,
  });
});

/**
 * Returns the Meter Readings entry sheet for all active metered subscriptions
 * for a given billing_month, including resolved tariff rates and 3-month kWh averages.
 */
export const getMeterSheet = asyncHandler(async (req, res) => {
  const { month } = req.query;

  const [tariffRes, subsRes, pricingRes] = await Promise.all([
    query(
      `SELECT id, billing_month, kwh_rate, mountain_surcharge_pct, exchange_rate, notes
       FROM monthly_tariffs
       WHERE billing_month = $1`,
      [month]
    ),
    query(
      `SELECT
        s.id AS subscription_id,
        s.subscriber_id,
        s.ampere_plan,
        s.monthly_fee,
        s.phase_type,
        s.meter_number,
        s.meter_max_value,
        s.last_meter_reading,
        s.previous_balance,
        s.last_updated_date,
        s.kwh_rate_override,
        s.is_mountain_zone,
        u.full_name AS subscriber_name,
        u.phone_number AS subscriber_phone,
        u.email AS subscriber_email,
        COALESCE((
          SELECT ROUND(AVG(b_hist.kwh_consumed)::numeric, 2)
          FROM (
            SELECT kwh_consumed
            FROM bills
            WHERE subscription_id = s.id
              AND billing_type = 'metered'
              AND kwh_consumed IS NOT NULL
              AND billing_month < $1
            ORDER BY billing_month DESC
            LIMIT 3
          ) b_hist
        ), 0) AS avg_kwh_3m,
        existing.id AS existing_bill_id,
        existing.previous_reading AS existing_previous_reading,
        existing.current_reading AS existing_current_reading,
        existing.kwh_consumed AS existing_kwh_consumed,
        existing.kwh_rate_applied AS existing_kwh_rate_applied,
        existing.consumption_cost_applied AS existing_consumption_cost_applied,
        existing.base_fee_applied AS existing_base_fee_applied,
        existing.reading_type AS existing_reading_type,
        existing.is_anomaly AS existing_is_anomaly,
        existing.amount_due AS existing_amount_due,
        existing.payment_status AS existing_payment_status,
        existing.notes AS existing_notes
       FROM subscriptions s
       JOIN users u ON u.id = s.subscriber_id
       LEFT JOIN bills existing
         ON existing.subscription_id = s.id AND existing.billing_month = $1
       WHERE s.status = 'active' AND s.billing_type = 'metered'
       ORDER BY COALESCE(s.meter_number, 'ZZZ'), u.full_name`,
      [month]
    ),
    query(
      `SELECT price_per_kwh, fixed_fee_by_amp, enable_fixed_amp_fee, currency_label
       FROM pricing_settings WHERE id = 1`
    ),
  ]);

  const tariff = tariffRes.rows[0] || null;
  const pricing = pricingRes.rows[0] || null;

  const rows = subsRes.rows.map((row) => {
    const rateInfo = resolveEffectiveRate(row, tariff, null, pricing?.price_per_kwh);
    const fixedFee = resolveFixedAmpFee(pricing, row.ampere_plan);
    return {
      ...row,
      base_fee: fixedFee.amount,
      fixed_fee_enabled: fixedFee.enabled,
      fixed_fee_configured: fixedFee.configured,
      effective_kwh_rate: rateInfo.rate,
      rate_source: rateInfo.source,
    };
  });

  res.status(200).json({
    billing_month: month,
    tariff,
    pricing_settings: pricing,
    subscriptions: rows,
  });
});

/**
 * Bulk submits meter readings (actual, estimated, rollover, or replacement),
 * calculates kWh & amount_due with tariff snapshot, checks anomalies,
 * updates last_meter_reading (and meter_number on replacement), and triggers notifications.
 */
export const submitMeterReadings = asyncHandler(async (req, res) => {
  const { billing_month, readings } = req.body;
  const client = await pool.connect();

  const created = [];
  const skipped = [];

  try {
    await client.query('BEGIN');

    const tariffRes = await client.query(
      `SELECT id, billing_month, kwh_rate, mountain_surcharge_pct, exchange_rate
       FROM monthly_tariffs
       WHERE billing_month = $1`,
      [billing_month]
    );
    const tariff = tariffRes.rows[0] || null;
    const pricingRes = await client.query(
      `SELECT price_per_kwh, fixed_fee_by_amp, enable_fixed_amp_fee
       FROM pricing_settings WHERE id = 1`
    );
    const pricing = pricingRes.rows[0] || null;

    for (const entry of readings) {
      const subRes = await client.query(
        `SELECT
          s.id,
          s.subscriber_id,
          s.ampere_plan,
          s.monthly_fee,
          s.billing_type,
          s.meter_number,
          s.meter_max_value,
          s.last_meter_reading,
          s.previous_balance,
          s.kwh_rate_override,
          s.is_mountain_zone,
          u.full_name,
          u.email,
          u.phone_number
         FROM subscriptions s
         JOIN users u ON u.id = s.subscriber_id
         WHERE s.id = $1`,
        [entry.subscription_id]
      );

      if (subRes.rowCount === 0) {
        throw ApiError.notFound(`Subscription #${entry.subscription_id} not found.`);
      }
      const sub = subRes.rows[0];
      if (sub.billing_type !== 'metered') {
        throw ApiError.badRequest(
          `Subscription #${sub.id} (${sub.full_name}) is a fixed-ampere plan, not metered.`
        );
      }

      // Skip if a bill already exists for this month
      const existingBill = await client.query(
        `SELECT id FROM bills WHERE subscription_id = $1 AND billing_month = $2`,
        [sub.id, billing_month]
      );
      if (existingBill.rowCount > 0) {
        skipped.push({
          subscription_id: sub.id,
          subscriber_name: sub.full_name,
          reason: 'Bill already exists for this month.',
        });
        continue;
      }

      const rateInfo = resolveEffectiveRate(
        sub,
        tariff,
        entry.kwh_rate_override,
        pricing?.price_per_kwh
      );
      if (rateInfo.rate === null) {
        throw ApiError.badRequest(
          `No monthly kWh tariff found for ${billing_month}. Set the tariff first or enter a rate override.`
        );
      }

      const prevReading =
        entry.previous_reading !== undefined
          ? Number(entry.previous_reading)
          : Number(sub.last_meter_reading || 0);
      const currReading = Number(entry.current_reading);
      const maxVal = Number(sub.meter_max_value || 99999);

      let kwhConsumed = 0;
      let autoNote = entry.notes || '';

      if (entry.reading_type === 'replacement') {
        if (entry.old_meter_final === undefined || entry.new_meter_start === undefined) {
          throw ApiError.badRequest(
            `Meter replacement for ${sub.full_name} requires old_meter_final and new_meter_start.`
          );
        }
        const oldFinal = Number(entry.old_meter_final);
        const newStart = Number(entry.new_meter_start);
        if (oldFinal < prevReading) {
          throw ApiError.badRequest('Old meter final reading cannot be less than previous reading.');
        }
        if (currReading < newStart) {
          throw ApiError.badRequest('New meter current reading cannot be less than install start reading.');
        }
        kwhConsumed = round2(oldFinal - prevReading + (currReading - newStart));
        const swapNote = `Meter replaced: old ${sub.meter_number || 'N/A'} (${prevReading} → ${oldFinal}), new ${entry.new_meter_number || sub.meter_number || 'N/A'} (${newStart} → ${currReading}).`;
        autoNote = autoNote ? `${swapNote} ${autoNote}` : swapNote;
      } else if (entry.reading_type === 'rollover') {
        if (currReading >= prevReading) {
          kwhConsumed = round2(currReading - prevReading);
        } else {
          kwhConsumed = round2(maxVal - prevReading + currReading);
          const rollNote = `Meter rollover at max register ${maxVal}.`;
          autoNote = autoNote ? `${rollNote} ${autoNote}` : rollNote;
        }
      } else {
        // actual or estimated
        if (currReading < prevReading) {
          throw ApiError.badRequest('Current reading cannot be less than previous reading.');
        }
        kwhConsumed = round2(currReading - prevReading);
        if (entry.reading_type === 'estimated') {
          const estNote = 'Estimated reading — reconcile on next actual read.';
          autoNote = autoNote ? `${estNote} ${autoNote}` : estNote;
        }
      }

      // 3-month rolling average for anomaly detection (> 2.5x average)
      const avgRes = await client.query(
        `SELECT COALESCE(AVG(kwh_consumed), 0) AS avg_kwh
         FROM (
           SELECT kwh_consumed
           FROM bills
           WHERE subscription_id = $1
             AND billing_type = 'metered'
             AND kwh_consumed IS NOT NULL
             AND billing_month < $2
           ORDER BY billing_month DESC
           LIMIT 3
         ) h`,
        [sub.id, billing_month]
      );
      const avgKwh = Number(avgRes.rows[0].avg_kwh || 0);
      const isAnomaly = avgKwh > 0 && kwhConsumed > avgKwh * 2.5;

      const fixedFee = resolveFixedAmpFee(pricing, sub.ampere_plan);
      if (fixedFee.enabled && !fixedFee.configured && entry.base_fee_override == null) {
        throw ApiError.badRequest(
          'A fixed fee must be configured for this ampere plan before issuing bills.'
        );
      }
      const baseFee = fixedFee.enabled
        ? round2(entry.base_fee_override ?? fixedFee.amount)
        : 0;
      const arrears = round2(sub.previous_balance || 0);
      const { consumptionCost, totalAmount } = calculateMeterBillAmount({
        consumptionKwh: kwhConsumed,
        pricePerKwh: rateInfo.rate,
        fixedFee: baseFee,
        arrears,
      });
      const amountDue = totalAmount;

      if (rateInfo.source === 'mountain_zone' && !autoNote.includes('Mountain')) {
        const mNote = `Mountain zone (+${tariff.mountain_surcharge_pct}%) applied.`;
        autoNote = autoNote ? `${mNote} ${autoNote}` : mNote;
      }

      const billInsert = await client.query(
        `INSERT INTO bills (
           subscription_id, billing_month, billing_type,
           previous_reading, current_reading, kwh_consumed,
           kwh_rate_applied, consumption_cost_applied, base_fee_applied, arrears_applied, paid_amount,
           meter_number_applied, meter_number_previous, reading_type,
           is_anomaly, notes, amount_due, payment_status, paid_at
         )
         VALUES ($1, $2, 'metered', $3, $4, $5, $6, $7, $8, $9, 0, $10, $11, $12, $13, $14, $15, 'unpaid', NULL)
         RETURNING id, subscription_id, billing_month, billing_type,
                   previous_reading, current_reading, kwh_consumed,
                   kwh_rate_applied, consumption_cost_applied, base_fee_applied, arrears_applied, paid_amount,
                   meter_number_applied, meter_number_previous, reading_type,
                   is_anomaly, notes, amount_due, payment_status, paid_at, created_at`,
        [
          sub.id,
          billing_month,
          prevReading,
          currReading,
          kwhConsumed,
          rateInfo.rate,
          consumptionCost,
          baseFee,
          arrears,
          entry.reading_type === 'replacement' && entry.new_meter_number
            ? entry.new_meter_number
            : sub.meter_number,
          sub.meter_number,
          entry.reading_type,
          isAnomaly,
          autoNote || null,
          amountDue,
        ]
      );

      // Update last_meter_reading (and meter_number if replaced)
      if (entry.reading_type === 'replacement' && entry.new_meter_number) {
        await client.query(
          `UPDATE subscriptions
           SET last_meter_reading = $1, meter_number = $2,
               last_updated_date = CURRENT_DATE, previous_balance = 0
           WHERE id = $3`,
          [currReading, entry.new_meter_number, sub.id]
        );
      } else {
        await client.query(
          `UPDATE subscriptions
           SET last_meter_reading = $1, last_updated_date = CURRENT_DATE, previous_balance = 0
           WHERE id = $2`,
          [currReading, sub.id]
        );
      }

      created.push({
        ...billInsert.rows[0],
        ampere_plan: sub.ampere_plan,
        subscriber_id: sub.subscriber_id,
        subscriber_name: sub.full_name,
        subscriber_email: sub.email,
        subscriber_phone: sub.phone_number,
      });
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  if (created.length > 0) {
    Promise.allSettled(
      created.map((bill) =>
        sendBillNotification({
          userId: bill.subscriber_id,
          billId: bill.id,
          fullName: bill.subscriber_name,
          email: bill.subscriber_email,
          phoneNumber: bill.subscriber_phone,
          amperePlan: bill.ampere_plan,
          billingMonth: bill.billing_month,
          amountDue: bill.amount_due,
          kwhConsumed: bill.kwh_consumed,
          eventType: 'bill_generated',
        })
      )
    );
  }

  res.status(201).json({
    billing_month,
    created_count: created.length,
    skipped_count: skipped.length,
    skipped,
    bills: created,
  });
});

export const updateBillStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { payment_status, paid_amount } = req.body;
  if (payment_status === 'partial') {
    const current = await query(`SELECT amount_due FROM bills WHERE id = $1`, [id]);
    if (current.rowCount === 0) {
      throw ApiError.notFound('Bill not found.');
    }
    if (paid_amount === undefined || Number(paid_amount) <= 0 || Number(paid_amount) >= Number(current.rows[0].amount_due)) {
      throw ApiError.badRequest('A partial payment must be greater than zero and less than the bill total.');
    }
  }
  const amountPaid =
    payment_status === 'paid'
      ? undefined
      : payment_status === 'unpaid'
        ? 0
        : Number(paid_amount);

  const result = await query(
    `UPDATE bills b
     SET
       paid_amount = CASE
         WHEN $1::varchar = 'paid' THEN b.amount_due
         WHEN $1::varchar = 'unpaid' THEN 0
         ELSE LEAST($3, b.amount_due)
       END,
       payment_status = CASE
         WHEN $1::varchar = 'paid' OR ($1::varchar = 'partial' AND $3 >= b.amount_due) THEN 'paid'
         WHEN $1::varchar = 'unpaid' OR $3 = 0 THEN 'unpaid'
         ELSE 'partial'
       END,
       paid_at = CASE
         WHEN $1::varchar = 'paid' OR ($1::varchar = 'partial' AND $3 >= b.amount_due) THEN NOW()
         ELSE NULL
       END
     FROM subscriptions s
     JOIN users u ON u.id = s.subscriber_id
     WHERE b.id = $2 AND s.id = b.subscription_id
     RETURNING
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
       b.reading_type,
       b.is_anomaly,
       b.notes,
       b.amount_due,
       b.payment_status,
       b.paid_at,
       b.created_at,
       s.ampere_plan,
       COALESCE(b.meter_number_applied, s.meter_number) AS meter_number,
       s.subscriber_id,
       u.full_name AS subscriber_name,
       u.email AS subscriber_email,
       u.phone_number AS subscriber_phone`,
    [payment_status, id, amountPaid]
  );

  if (result.rowCount === 0) {
    throw ApiError.notFound('Bill not found.');
  }

  const bill = result.rows[0];

  if (bill.payment_status === 'paid') {
    void sendBillNotification({
      userId: bill.subscriber_id,
      billId: bill.id,
      fullName: bill.subscriber_name,
      email: bill.subscriber_email,
      phoneNumber: bill.subscriber_phone,
      amperePlan: bill.ampere_plan,
      billingMonth: bill.billing_month,
      amountDue: bill.amount_due,
      kwhConsumed: bill.kwh_consumed,
      eventType: 'bill_paid',
    });
  }

  res.status(200).json({ bill });
});

export const deleteBill = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const billResult = await client.query(
      `SELECT b.id, b.subscription_id, b.billing_month, b.billing_type,
              b.previous_reading, b.arrears_applied, b.reading_type,
              b.meter_number_previous
       FROM bills b
       JOIN subscriptions s ON s.id = b.subscription_id
       WHERE b.id = $1
       FOR UPDATE OF s`,
      [id]
    );
    if (billResult.rowCount === 0) {
      throw ApiError.notFound('Bill not found.');
    }

    const bill = billResult.rows[0];
    if (bill.billing_type === 'metered') {
      const laterBill = await client.query(
        `SELECT 1 FROM bills
         WHERE subscription_id = $1 AND billing_type = 'metered'
           AND billing_month > $2
         LIMIT 1`,
        [bill.subscription_id, bill.billing_month]
      );
      if (laterBill.rowCount > 0) {
        throw ApiError.badRequest(
          'Delete later meter bills first before undoing this reading.'
        );
      }

      const previousDate = await client.query(
        `SELECT created_at::date AS last_updated_date
         FROM bills
         WHERE subscription_id = $1 AND billing_type = 'metered'
           AND billing_month < $2
         ORDER BY billing_month DESC
         LIMIT 1`,
        [bill.subscription_id, bill.billing_month]
      );
      await client.query(
        `UPDATE subscriptions
         SET last_meter_reading = $1,
             previous_balance = $2,
             last_updated_date = $3,
             meter_number = CASE
               WHEN $4 IS NOT NULL OR $5 = 'replacement' THEN $4
               ELSE meter_number
             END
         WHERE id = $6`,
        [
          bill.previous_reading,
          bill.arrears_applied,
          previousDate.rows[0]?.last_updated_date || null,
          bill.meter_number_previous,
          bill.reading_type,
          bill.subscription_id,
        ]
      );
    }

    await client.query(`DELETE FROM bills WHERE id = $1`, [id]);
    await client.query('COMMIT');
    res.status(200).json({
      message: 'Bill deleted successfully.',
      deleted: { id: bill.id },
    });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
});
