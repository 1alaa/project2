import { query } from '../config/db.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listTariffs = asyncHandler(async (req, res) => {
  const { page, limit } = req.query;
  const offset = (page - 1) * limit;

  const [countResult, dataResult] = await Promise.all([
    query(`SELECT COUNT(*)::int AS total FROM monthly_tariffs`),
    query(
      `SELECT id, billing_month, kwh_rate, mountain_surcharge_pct, exchange_rate, notes, created_at
       FROM monthly_tariffs
       ORDER BY billing_month DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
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

export const upsertTariff = asyncHandler(async (req, res) => {
  const { month } = req.params;
  const { kwh_rate, mountain_surcharge_pct, exchange_rate, notes } = req.body;

  const result = await query(
    `INSERT INTO monthly_tariffs (billing_month, kwh_rate, mountain_surcharge_pct, exchange_rate, notes)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (billing_month) DO UPDATE SET
       kwh_rate = EXCLUDED.kwh_rate,
       mountain_surcharge_pct = EXCLUDED.mountain_surcharge_pct,
       exchange_rate = EXCLUDED.exchange_rate,
       notes = EXCLUDED.notes
     RETURNING id, billing_month, kwh_rate, mountain_surcharge_pct, exchange_rate, notes, created_at`,
    [month, kwh_rate, mountain_surcharge_pct, exchange_rate ?? null, notes || null]
  );

  res.status(200).json({ tariff: result.rows[0] });
});

export const deleteTariff = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const result = await query(
    `DELETE FROM monthly_tariffs WHERE id = $1 RETURNING id, billing_month`,
    [id]
  );
  if (result.rowCount === 0) {
    throw ApiError.notFound('Tariff not found.');
  }
  res.status(200).json({
    message: 'Tariff deleted successfully.',
    deleted: result.rows[0],
  });
});
