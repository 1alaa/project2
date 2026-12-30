import { z } from 'zod';
import { amperePlanSchema, idParamSchema, paginationQuerySchema } from './common.js';
import { meteredFieldsSchema } from './subscriber.validator.js';

export const listSubscriptionsSchema = {
  query: paginationQuerySchema.extend({
    status: z.enum(['active', 'suspended']).optional(),
    ampere_plan: z.string().trim().toUpperCase().max(10).optional(),
    billing_type: z.enum(['fixed', 'metered']).optional(),
    search: z.string().trim().max(120).optional(),
  }),
};

export const createSubscriptionSchema = {
  body: z.object({
    subscriber_id: z.coerce.number().int().positive('subscriber_id must be a positive integer.'),
    ampere_plan: amperePlanSchema.nullable().optional(),
    monthly_fee: z.coerce.number().min(0, 'Monthly fee must be 0 or greater.').max(100000),
    start_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must use YYYY-MM-DD format.')
      .optional(),
    status: z.enum(['active', 'suspended']).default('active'),
    ...meteredFieldsSchema,
  }).refine((data) => data.billing_type === 'metered' || Boolean(data.ampere_plan), {
    path: ['ampere_plan'],
    message: 'Ampere plan is required for fixed billing.',
  }),
};

export const updateSubscriptionSchema = {
  params: idParamSchema,
  body: z
    .object({
      ampere_plan: amperePlanSchema.nullable().optional(),
      monthly_fee: z.coerce.number().min(0).max(100000).optional(),
      start_date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must use YYYY-MM-DD format.')
        .optional(),
      status: z.enum(['active', 'suspended']).optional(),
      billing_type: z.enum(['fixed', 'metered']).optional(),
      phase_type: z.enum(['single', 'three_phase']).optional(),
      meter_number: z
        .union([z.string().trim().min(1).max(50), z.literal(''), z.null()])
        .optional()
        .transform((val) => (val === '' ? null : val)),
      meter_max_value: z.coerce.number().positive().optional(),
      last_meter_reading: z.coerce.number().min(0).optional(),
      previous_balance: z.coerce.number().min(0).optional(),
      note: z.string().trim().max(500).nullable().optional(),
      kwh_rate_override: z
        .union([z.coerce.number().min(0).max(100), z.literal(''), z.null()])
        .optional()
        .transform((val) => (val === '' ? null : val)),
      is_mountain_zone: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update.',
    }),
};

export const subscriptionIdSchema = {
  params: idParamSchema,
};
