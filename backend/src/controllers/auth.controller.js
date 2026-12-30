import bcrypt from 'bcryptjs';
import { BCRYPT_SALT_ROUNDS, ROLES } from '../config/constants.js';
import { query } from '../config/db.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { signAccessToken } from '../utils/token.js';
import { normalizePhone } from '../validators/common.js';

export const signup = asyncHandler(async (req, res) => {
  const { full_name, phone_number, email, password } = req.body;

  // Check duplicates upfront for a friendlier combined response
  const existingPhone = await query('SELECT id FROM users WHERE phone_number = $1', [phone_number]);
  if (existingPhone.rowCount > 0) {
    throw ApiError.conflict('A user with this phone number already exists.');
  }

  if (email) {
    const existingEmail = await query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [email]);
    if (existingEmail.rowCount > 0) {
      throw ApiError.conflict('A user with this email address already exists.');
    }
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  // Public signup strictly assigns the 'subscriber' role.
  const result = await query(
    `INSERT INTO users (full_name, phone_number, email, password_hash, role)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, full_name, phone_number, email, role, created_at`,
    [full_name, phone_number, email || null, passwordHash, ROLES.SUBSCRIBER]
  );

  const user = result.rows[0];
  const token = signAccessToken(user);

  res.status(201).json({
    token,
    user,
  });
});

export const login = asyncHandler(async (req, res) => {
  const { identifier, password } = req.body;
  const isEmail = identifier.includes('@');
  const lookup = isEmail ? identifier.toLowerCase() : normalizePhone(identifier);

  const result = await query(
    `SELECT id, full_name, phone_number, email, password_hash, role, created_at
     FROM users
     WHERE ${isEmail ? 'LOWER(email) = $1' : 'phone_number = $1'}
     LIMIT 1`,
    [lookup]
  );

  if (result.rowCount === 0) {
    throw ApiError.unauthorized('Invalid credentials. Please check your phone/email and password.');
  }

  const row = result.rows[0];
  const passwordValid = await bcrypt.compare(password, row.password_hash);
  if (!passwordValid) {
    throw ApiError.unauthorized('Invalid credentials. Please check your phone/email and password.');
  }

  const user = {
    id: row.id,
    full_name: row.full_name,
    phone_number: row.phone_number,
    email: row.email,
    role: row.role,
    created_at: row.created_at,
  };

  const token = signAccessToken(user);

  res.status(200).json({
    token,
    user,
  });
});

export const me = asyncHandler(async (req, res) => {
  const subResult = await query(
    `SELECT id, subscriber_id, ampere_plan, monthly_fee, billing_type, phase_type,
            meter_number, meter_max_value, last_meter_reading, previous_balance,
            last_updated_date, note, start_date, status, created_at
     FROM subscriptions
     WHERE subscriber_id = $1
     ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, id DESC
     LIMIT 1`,
    [req.user.id]
  );

  res.status(200).json({
    user: req.user,
    subscription: subResult.rows[0] || null,
  });
});

export const logout = asyncHandler(async (_req, res) => {
  res.status(200).json({
    message: 'Logged out successfully.',
  });
});
