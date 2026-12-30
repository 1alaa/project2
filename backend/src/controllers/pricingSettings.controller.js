import { query } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const SELECT_SETTINGS = `
  SELECT price_per_kwh, fixed_fee_by_amp, enable_fixed_amp_fee, currency_label
  FROM pricing_settings
  WHERE id = 1
`;

export const getPricingSettings = asyncHandler(async (_req, res) => {
  const result = await query(SELECT_SETTINGS);
  res.status(200).json({ settings: result.rows[0] });
});

export const updatePricingSettings = asyncHandler(async (req, res) => {
  const { price_per_kwh, fixed_fee_by_amp, enable_fixed_amp_fee, currency_label } = req.body;
  const result = await query(
    `INSERT INTO pricing_settings (
       id, price_per_kwh, fixed_fee_by_amp, currency_label, enable_fixed_amp_fee
     )
     VALUES (1, $1, $2::jsonb, $3, COALESCE($4::boolean, FALSE))
     ON CONFLICT (id) DO UPDATE SET
       price_per_kwh = EXCLUDED.price_per_kwh,
       fixed_fee_by_amp = EXCLUDED.fixed_fee_by_amp,
       currency_label = EXCLUDED.currency_label,
       enable_fixed_amp_fee = COALESCE($4::boolean, pricing_settings.enable_fixed_amp_fee)
     RETURNING price_per_kwh, fixed_fee_by_amp, enable_fixed_amp_fee, currency_label`,
    [price_per_kwh, JSON.stringify(fixed_fee_by_amp), currency_label, enable_fixed_amp_fee ?? null]
  );
  res.status(200).json({ settings: result.rows[0] });
});
