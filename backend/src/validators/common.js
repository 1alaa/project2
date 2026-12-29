import { z } from 'zod';

export const normalizePhone = (value) => value.replace(/[\s\-()]/g, '');

export const phoneSchema = z
  .string()
  .trim()
  .transform(normalizePhone)
  .refine((val) => /^\+?[0-9]{7,15}$/.test(val), {
    message: 'Phone number must contain 7 to 15 digits (optional leading +).',
  });

export const optionalEmailSchema = z
  .union([z.string().trim().toLowerCase().email('Please provide a valid email address.'), z.literal(''), z.null()])
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

export const billingMonthSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Billing month must use YYYY-MM format.');

export const amperePlanSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[1-9]\d{0,2}A$/, 'Ampere plan must be formatted like 5A, 10A, 15A.');

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive('ID must be a positive integer.'),
});

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
