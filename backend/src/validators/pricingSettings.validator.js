import { z } from 'zod';

export const updatePricingSettingsSchema = {
  body: z.object({
    price_per_kwh: z.coerce.number().min(0).max(100000),
    fixed_fee_by_amp: z.record(
      z.string().regex(/^[0-9]+A?$/),
      z.coerce.number().min(0).max(99999999.99)
    ),
    enable_fixed_amp_fee: z.boolean().optional(),
    currency_label: z.string().trim().min(1).max(12),
  }),
};
