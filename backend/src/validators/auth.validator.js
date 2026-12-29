import { z } from 'zod';
import { optionalEmailSchema, phoneSchema } from './common.js';

export const signupSchema = {
  body: z.object({
    full_name: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(120, 'Full name cannot exceed 120 characters.'),
    phone_number: phoneSchema,
    email: optionalEmailSchema,
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long.')
      .max(72, 'Password cannot exceed 72 characters.'),
  }),
};

export const loginSchema = {
  body: z.object({
    identifier: z
      .string()
      .trim()
      .min(3, 'Enter your phone number or email address.'),
    password: z.string().min(1, 'Password is required.'),
  }),
};
