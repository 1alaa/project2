import { ApiError } from '../utils/apiError.js';
import { env } from '../config/env.js';

const UNIQUE_CONSTRAINT_MESSAGES = {
  users_phone_number_key: 'A user with this phone number already exists.',
  users_email_key: 'A user with this email address already exists.',
  idx_users_email_lower: 'A user with this email address already exists.',
  idx_subscriptions_one_active_per_user:
    'This subscriber already has an active subscription. Suspend or update it first.',
  idx_subscriptions_meter_number:
    'This meter number is already assigned to another subscription.',
  uq_bills_subscription_month:
    'A bill already exists for this subscription and billing month.',
  monthly_tariffs_billing_month_key:
    'A tariff already exists for this billing month.',
};

function mapPostgresError(err) {
  switch (err.code) {
    case '23505': {
      const message =
        UNIQUE_CONSTRAINT_MESSAGES[err.constraint] ||
        'A record with this unique value already exists.';
      return new ApiError(409, 'CONFLICT', message, [
        err.constraint ? { constraint: err.constraint } : null,
      ].filter(Boolean));
    }
    case '23503':
      return new ApiError(400, 'FOREIGN_KEY_VIOLATION', 'Referenced record does not exist.');
    case '22P02':
      return new ApiError(400, 'INVALID_FORMAT', 'One or more parameters have an invalid format.');
    case '23514':
      return new ApiError(
        400,
        'CONSTRAINT_VIOLATION',
        'Submitted values violate database validation rules.'
      );
    default:
      return null;
  }
}

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, _req, res, _next) => {
  let apiError = err instanceof ApiError ? err : mapPostgresError(err);

  if (!apiError) {
    if (err.type === 'entity.parse.failed') {
      apiError = ApiError.badRequest('Malformed JSON request body.');
    } else if (err.message === 'CORS_NOT_ALLOWED') {
      apiError = ApiError.forbidden('Origin is not allowed by CORS policy.');
    } else {
      console.error('[error] Unhandled error:', err);
      apiError = new ApiError(500, 'INTERNAL_ERROR', 'An unexpected server error occurred.');
    }
  }

  const payload = {
    error: {
      code: apiError.code,
      message: apiError.message,
      details: apiError.details || [],
    },
  };

  if (!env.isProduction && apiError.statusCode >= 500) {
    payload.error.stack = err.stack;
  }

  res.status(apiError.statusCode).json(payload);
};
