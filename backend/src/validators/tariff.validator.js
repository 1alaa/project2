import { z } from 'zod';
import { billingMonthSchema, idParamSchema, paginationQuerySchema } from './common.js';

export const upsertTariffSchema = {
  params: z.object({
    month: billingMonthSchema,
  }),
  body: z.object({
    kwh_rate: z.coerce.number().min(0, 'kWh rate must be 0 or greater.').max(100),
    mountain_surcharge_pct: z.coerce.number().min(0).max(100).default(10),
    exchange_rate: z
      .union([z.coerce.number().positive(), z.literal(''), z.null()])
      .optional()
      .transform((val) => (val === '' || val === undefined ? null : val)),
    notes: z.string().trim().max(300).optional().nullable(),
  }),
};

export const listTariffsSchema = {
  query: paginationQuerySchema,
};

export const tariffIdSchema = {
  params: idParamSchema,
};
