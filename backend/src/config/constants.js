export const ROLES = Object.freeze({
  ADMIN: 'admin',
  SUBSCRIBER: 'subscriber',
});

export const SUBSCRIPTION_STATUS = Object.freeze({
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
});

export const PAYMENT_STATUS = Object.freeze({
  PAID: 'paid',
  UNPAID: 'unpaid',
});

export const AMPERE_PLANS = Object.freeze([
  { label: '5A', amperes: 5, defaultFee: 35.0 },
  { label: '10A', amperes: 10, defaultFee: 65.0 },
  { label: '15A', amperes: 15, defaultFee: 95.0 },
  { label: '20A', amperes: 20, defaultFee: 125.0 },
  { label: '30A', amperes: 30, defaultFee: 180.0 },
]);

export const BCRYPT_SALT_ROUNDS = 12;
