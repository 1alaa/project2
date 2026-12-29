export const APP_NAME = import.meta.env.VITE_APP_NAME || 'GridPay Utility';
export const CURRENCY_SYMBOL = import.meta.env.VITE_CURRENCY_SYMBOL || '$';

export const AMPERE_PLANS = [
  { label: '5A', defaultFee: 35 },
  { label: '10A', defaultFee: 65 },
  { label: '15A', defaultFee: 95 },
  { label: '20A', defaultFee: 125 },
  { label: '30A', defaultFee: 180 },
];

export const TOKEN_STORAGE_KEY = 'gridpay_auth_token';
