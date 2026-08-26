import apiServerClient from '@/lib/apiServerClient';
import pb from '@/lib/pocketbaseClient';

async function apiCall(url, options = {}) {
  const token = pb.authStore.token;
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await apiServerClient.fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const paymentApi = {
  getMethods: () => apiCall('/payments/methods'),
  validateCoupon: (payload) => apiCall('/payments/coupon/validate', { method: 'POST', body: JSON.stringify(payload) }),
  checkout: (payload) => apiCall('/payments/checkout', { method: 'POST', body: JSON.stringify(payload) }),
  retry: (payload) => apiCall('/payments/retry', { method: 'POST', body: JSON.stringify(payload) }),
  verify: (payload) => apiCall('/payments/verify', { method: 'POST', body: JSON.stringify(payload) }),
  transactionStatus: (id) => apiCall(`/payments/transactions/${id}/status`),
  cancelTransaction: (id) => apiCall(`/payments/transactions/${id}/cancel`, { method: 'POST' }),
  myOrders: () => apiCall('/payments/orders'),
  getOrder: (id) => apiCall(`/payments/orders/${id}`),
  getInvoice: (id) => apiCall(`/payments/invoice/${id}`),
  adminStats: () => apiCall('/payments/admin/stats'),
  adminTransactions: (params) =>
    apiCall(`/payments/admin/transactions?${new URLSearchParams(params).toString()}`),
  adminSettings: () => apiCall('/payments/admin/settings'),
  updateAdminSettings: (payload) =>
    apiCall('/payments/admin/settings', { method: 'PUT', body: JSON.stringify(payload) }),
};

export const orderApi = {
  getDeliveryZones: () => apiCall('/orders/delivery-zones'),
  createOrder: (payload) => apiCall('/orders/create', { method: 'POST', body: JSON.stringify(payload) }),
  getOrder: (id) => apiCall(`/orders/${id}`),
  myOrders: (params) =>
    apiCall(`/orders/customer/me${params ? `?${new URLSearchParams(params).toString()}` : ''}`),
  statusHistory: (id) => apiCall(`/orders/${id}/status-history`),
  cancelOrder: (id, reason) => apiCall(`/orders/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) }),
  adminAllOrders: (params) =>
    apiCall(`/orders/admin/all${params ? `?${new URLSearchParams(params).toString()}` : ''}`),
  adminReporting: () => apiCall('/orders/admin/reporting'),
  adminUpdateStatus: (id, payload) =>
    apiCall(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify(payload) }),
  adminUpdatePaymentStatus: (id, payload) =>
    apiCall(`/orders/${id}/payment-status`, { method: 'PATCH', body: JSON.stringify(payload) }),
};

export default paymentApi;
