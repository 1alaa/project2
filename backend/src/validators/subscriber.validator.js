import { z } from 'zod';
import {
  amperePlanSchema,
  idParamSchema,
  optionalEmailSchema,
  paginationQuerySchema,
  phoneSchema,
} from './common.js';

export const meteredFieldsSchema = {
  billing_type: z.enum(['fixed', 'metered']).default('fixed'),
  phase_type: z.enum(['single', 'three_phase']).default('single'),
  meter_number: z
    .union([z.string().trim().min(1).max(50), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  meter_max_value: z.coerce.number().positive('Meter max value must be greater than 0.').default(99999),
  last_meter_reading: z.coerce.number().min(0, 'Initial meter reading cannot be negative.').default(0),
  kwh_rate_override: z
    .union([z.coerce.number().min(0).max(100), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  is_mountain_zone: z.boolean().default(false),
};

const initialSubscriptionSchema = z.object({
  ampere_plan: amperePlanSchema,
  monthly_fee: z.coerce.number().min(0, 'Monthly fee must be 0 or greater.').max(100000),
  start_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must use YYYY-MM-DD format.')
    .optional(),
  status: z.enum(['active', 'suspended']).default('active'),
  ...meteredFieldsSchema,
});

export const listSubscribersSchema = {
  query: paginationQuerySchema.extend({
    search: z.string().trim().max(120).optional(),
    status: z.enum(['active', 'suspended', 'none']).optional(),
    ampere_plan: z.string().trim().toUpperCase().max(10).optional(),
    billing_type: z.enum(['fixed', 'metered']).optional(),
  }),
};

export const createSubscriberSchema = {
  body: z.object({
    full_name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
    phone_number: phoneSchema,
    email: optionalEmailSchema,
    password: z.string().min(8, 'Password must be at least 8 characters.').max(72),
    subscription: initialSubscriptionSchema.optional(),
  }),
};

export const updateSubscriberSchema = {
  params: idParamSchema,
  body: z
    .object({
      full_name: z.string().trim().min(2).max(120).optional(),
      phone_number: phoneSchema.optional(),
      email: optionalEmailSchema,
      password: z.string().min(8).max(72).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update.',
    }),
};

export const subscriberIdSchema = {
  params: idParamSchema,
};
