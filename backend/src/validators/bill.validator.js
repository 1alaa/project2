import { z } from 'zod';
import { billingMonthSchema, idParamSchema, paginationQuerySchema } from './common.js';

export const listBillsSchema = {
  query: paginationQuerySchema.extend({
    month: billingMonthSchema.optional(),
    payment_status: z.enum(['paid', 'unpaid', 'partial']).optional(),
    billing_type: z.enum(['fixed', 'metered']).optional(),
    subscriber_id: z.coerce.number().int().positive().optional(),
    search: z.string().trim().max(120).optional(),
  }),
};

export const createBillSchema = {
  body: z.object({
    subscription_id: z.coerce.number().int().positive('subscription_id must be a positive integer.'),
    billing_month: billingMonthSchema,
    amount_due: z.coerce.number().min(0).max(100000).optional(),
    notes: z.string().trim().max(400).optional().nullable(),
  }),
};

export const generateMonthlyBillsSchema = {
  body: z.object({
    billing_month: billingMonthSchema,
  }),
};

export const meterSheetQuerySchema = {
  query: z.object({
    month: billingMonthSchema,
  }),
};

const singleMeterReadingSchema = z.object({
  subscription_id: z.coerce.number().int().positive(),
  reading_type: z.enum(['actual', 'estimated', 'rollover', 'replacement']).default('actual'),
  previous_reading: z.coerce.number().min(0).optional(),
  current_reading: z.coerce.number().min(0, 'Current reading cannot be negative.'),
  // Used only when reading_type === 'replacement'
  old_meter_final: z.coerce.number().min(0).optional(),
  new_meter_number: z.string().trim().min(1).max(50).optional(),
  new_meter_start: z.coerce.number().min(0).optional(),
  kwh_rate_override: z
    .union([z.coerce.number().min(0).max(100), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  base_fee_override: z
    .union([z.coerce.number().min(0).max(100000), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val === '' || val === undefined ? null : val)),
  notes: z.string().trim().max(400).optional().nullable(),
});

export const submitMeterReadingsSchema = {
  body: z.object({
    billing_month: billingMonthSchema,
    readings: z.array(singleMeterReadingSchema).min(1, 'Provide at least one meter reading.').max(200),
  }),
};

export const updateBillStatusSchema = {
  params: idParamSchema,
  body: z.object({
    payment_status: z.enum(['paid', 'unpaid', 'partial']),
    paid_amount: z.coerce.number().min(0).optional(),
  }),
};

export const billIdSchema = {
  params: idParamSchema,
};

export const listMyBillsSchema = {
  query: paginationQuerySchema.extend({
    payment_status: z.enum(['paid', 'unpaid', 'partial']).optional(),
    year: z.string().regex(/^\d{4}$/, 'Year must be a 4-digit value.').optional(),
  }),
};

export const adminSummarySchema = {
  query: z.object({
    month: billingMonthSchema.optional(),
  }),
};

export const listNotificationsSchema = {
  query: paginationQuerySchema.extend({
    event_type: z.enum(['bill_generated', 'bill_paid']).optional(),
    status: z.enum(['sent', 'mocked', 'failed']).optional(),
  }),
};
