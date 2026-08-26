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

export const inventoryApi = {
  // Public availability
  availability: () => apiCall('/inventory/availability'),
  variantAvailability: (variantId) => apiCall(`/inventory/availability/variant/${variantId}`),
  builderOptions: () => apiCall('/inventory/options'),
  check: (items) => apiCall('/inventory/check', { method: 'POST', body: JSON.stringify({ items }) }),

  // Reservations
  reserve: (payload) => apiCall('/inventory/reserve', { method: 'POST', body: JSON.stringify(payload) }),
  release: (reservationCode) =>
    apiCall('/inventory/release', { method: 'POST', body: JSON.stringify({ reservationCode }) }),

  // Admin
  adminOverview: () => apiCall('/inventory/admin/overview'),
  adminItems: (params) =>
    apiCall(`/inventory/admin/items?${new URLSearchParams(params || {}).toString()}`),
  adminCreateItem: (payload) =>
    apiCall('/inventory/admin/items', { method: 'POST', body: JSON.stringify(payload) }),
  adminUpdateItem: (id, payload) =>
    apiCall(`/inventory/admin/items/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  adminDeleteItem: (id) => apiCall(`/inventory/admin/items/${id}`, { method: 'DELETE' }),
  adminAdjust: (id, payload) =>
    apiCall(`/inventory/admin/items/${id}/adjust`, { method: 'POST', body: JSON.stringify(payload) }),
  adminHistory: (params) =>
    apiCall(`/inventory/admin/history?${new URLSearchParams(params || {}).toString()}`),
  adminAlerts: () => apiCall('/inventory/admin/alerts'),
  adminRecipe: (bouquetId) => apiCall(`/inventory/admin/recipes/${bouquetId}`),
  adminAddRecipeComponent: (payload) =>
    apiCall('/inventory/admin/recipes', { method: 'POST', body: JSON.stringify(payload) }),
  adminRemoveRecipeComponent: (id) =>
    apiCall(`/inventory/admin/recipes/${id}`, { method: 'DELETE' }),
  adminSyncCatalog: (products) =>
    apiCall('/inventory/admin/sync-catalog', { method: 'POST', body: JSON.stringify({ products }) }),
};

export default inventoryApi;
