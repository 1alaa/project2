import { apiRequest } from './client.js';

export const authApi = {
  signup: (payload) => apiRequest('/auth/signup', { method: 'POST', body: payload }),
  login: (payload) => apiRequest('/auth/login', { method: 'POST', body: payload }),
  me: () => apiRequest('/auth/me'),
  logout: () => apiRequest('/auth/logout', { method: 'POST' }),
};

export const adminApi = {
  summary: (month) => apiRequest('/admin/summary', { params: { month } }),
  notifications: (params) => apiRequest('/admin/notifications', { params }),
  resetDemoData: () => apiRequest('/admin/reset-demo-data', { method: 'POST' }),
};

export const subscribersApi = {
  list: (params) => apiRequest('/subscribers', { params }),
  get: (id) => apiRequest(`/subscribers/${id}`),
  create: (payload) => apiRequest('/subscribers', { method: 'POST', body: payload }),
  update: (id, payload) => apiRequest(`/subscribers/${id}`, { method: 'PATCH', body: payload }),
  remove: (id) => apiRequest(`/subscribers/${id}`, { method: 'DELETE' }),
};

export const subscriptionsApi = {
  list: (params) => apiRequest('/subscriptions', { params }),
  create: (payload) => apiRequest('/subscriptions', { method: 'POST', body: payload }),
  update: (id, payload) => apiRequest(`/subscriptions/${id}`, { method: 'PATCH', body: payload }),
  remove: (id) => apiRequest(`/subscriptions/${id}`, { method: 'DELETE' }),
};

export const billsApi = {
  list: (params) => apiRequest('/bills', { params }),
  get: (id) => apiRequest(`/bills/${id}`),
  create: (payload) => apiRequest('/bills', { method: 'POST', body: payload }),
  generateMonthly: (billing_month) =>
    apiRequest('/bills/generate-monthly', { method: 'POST', body: { billing_month } }),
  meterSheet: (month) => apiRequest('/bills/meter-sheet', { params: { month } }),
  submitMeterReadings: (payload) =>
    apiRequest('/bills/meter-readings', { method: 'POST', body: payload }),
  updateStatus: (id, payment_status, paid_amount) =>
    apiRequest(`/bills/${id}/status`, {
      method: 'PATCH',
      body: { payment_status, ...(paid_amount === undefined ? {} : { paid_amount }) },
    }),
  remove: (id) => apiRequest(`/bills/${id}`, { method: 'DELETE' }),
};

export const tariffsApi = {
  list: (params) => apiRequest('/tariffs', { params }),
  upsert: (month, payload) => apiRequest(`/tariffs/${month}`, { method: 'PUT', body: payload }),
  remove: (id) => apiRequest(`/tariffs/${id}`, { method: 'DELETE' }),
};

export const pricingSettingsApi = {
  get: () => apiRequest('/pricing-settings'),
  update: (payload) => apiRequest('/pricing-settings', { method: 'PUT', body: payload }),
};

export const meApi = {
  subscription: () => apiRequest('/me/subscription'),
  bills: (params) => apiRequest('/me/bills', { params }),
  bill: (id) => apiRequest(`/me/bills/${id}`),
};
