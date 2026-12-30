import { CURRENCY_SYMBOL } from './constants.js';

function getLocale() {
  try {
    return localStorage.getItem('gridpay_language') === 'ar' ? 'ar-LB' : 'en-US';
  } catch {
    return 'en-US';
  }
}

export function getConfiguredAmpereFee(plan, fallback) {
  try {
    if (localStorage.getItem('gridpay_enable_fixed_amp_fee') !== 'true') return fallback;
    const fees = JSON.parse(localStorage.getItem('gridpay_fixed_fee_by_amp') || '{}');
    const configured = fees[plan] ?? fees[String(plan).replace(/A$/, '')];
    return configured === undefined ? fallback : configured;
  } catch {
    return fallback;
  }
}

export function getCurrencyLabel() {
  try {
    return localStorage.getItem('gridpay_currency_label') || CURRENCY_SYMBOL;
  } catch {
    // Use the configured default when browser storage is unavailable.
    return CURRENCY_SYMBOL;
  }
}

export function formatCurrency(value) {
  const num = Number(value ?? 0);
  const currency = getCurrencyLabel();
  const formatted = (Number.isNaN(num) ? 0 : num).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency === '$' ? `${currency}${formatted}` : `${formatted} ${currency}`;
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString(getLocale(), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(getLocale(), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatBillingMonth(value) {
  if (!value) return '—';
  const [year, month] = String(value).split('-');
  const d = new Date(Date.UTC(Number(year), Number(month) - 1, 1));
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(getLocale(), {
    year: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

export function getCurrentBillingMonth() {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function getTodayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}
