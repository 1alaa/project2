import dotenv from 'dotenv';

dotenv.config();

const parseOrigins = (raw) => {
  const origins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'https://1alaa.github.io',
  ];

  [raw, process.env.FRONTEND_URL].forEach((value) => {
    String(value || '')
      .split(',')
      .map((origin) => origin.trim().replace(/\/+$/, ''))
      .filter(Boolean)
      .forEach((origin) => origins.push(origin));
  });

  return [...new Set(origins)];
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: Number.parseInt(process.env.PORT || '5001', 10),

  databaseUrl:
    process.env.DATABASE_URL ||
    'postgresql://postgres:postgrespassword@localhost:5432/generator_platform',
  pgSsl: process.env.PG_SSL === 'true',

  jwtSecret: process.env.JWT_SECRET || 'dev-only-insecure-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',

  corsOrigins: parseOrigins(process.env.CORS_ORIGINS),

  seed: {
    adminName: process.env.SEED_ADMIN_NAME || 'Owner Admin',
    adminPhone: process.env.SEED_ADMIN_PHONE || '+96170000001',
    adminEmail: process.env.SEED_ADMIN_EMAIL || 'admin@gridpay.local',
    adminPassword: process.env.SEED_ADMIN_PASSWORD || 'ChangeMeAdmin123!',
    demoPassword: process.env.SEED_DEMO_PASSWORD || 'ChangeMeUser123!',
  },

  notifications: {
    mode: (process.env.NOTIFICATION_MODE || 'mock').toLowerCase(),
    smtpHost: process.env.SMTP_HOST || '',
    smtpPort: Number.parseInt(process.env.SMTP_PORT || '587', 10),
    smtpSecure: process.env.SMTP_SECURE === 'true',
    smtpUser: process.env.SMTP_USER || '',
    smtpPass: process.env.SMTP_PASS || '',
    smtpFrom: process.env.SMTP_FROM || 'GridPay Billing <noreply@gridpay.local>',
  },
};

if (env.isProduction && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24)) {
  console.warn(
    '[config] WARNING: JWT_SECRET should be set to a strong random string (>= 24 chars) in production.'
  );
}
