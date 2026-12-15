const BASE_URL = '/api';
const CSRF_COOKIE = 'webshop3d_csrf';
const CSRF_HEADER = 'X-CSRF-Token';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export class ApiError extends Error {
  constructor(message, status = 0, fields = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

function readCookie(name) {
  if (typeof document === 'undefined' || !document.cookie) return null;
  const prefix = `${name}=`;
  for (const part of document.cookie.split(';')) {
    const value = part.trim();
    if (value.startsWith(prefix)) return decodeURIComponent(value.slice(prefix.length));
  }
  return null;
}

let csrfInflight = null;

async function fetchCsrfToken() {
  if (!csrfInflight) {
    csrfInflight = request('/auth/csrf', { retry: false })
      .then((data) => data?.csrf_token || readCookie(CSRF_COOKIE))
      .finally(() => { csrfInflight = null; });
  }
  return csrfInflight;
}

async function csrfToken({ refresh = false } = {}) {
  if (!refresh) {
    const existing = readCookie(CSRF_COOKIE);
    if (existing) return existing;
  }
  return fetchCsrfToken();
}

async function request(path, { method = 'GET', body, formData, retry = true } = {}) {
  const verb = String(method).toUpperCase();
  const unsafe = !SAFE_METHODS.has(verb);
  const options = { method: verb, credentials: 'same-origin' };
  const headers = {};

  if (formData) {
    options.body = formData;
  } else if (body) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  if (unsafe) {
    const token = await csrfToken();
    if (token) headers[CSRF_HEADER] = token;
  }

  if (Object.keys(headers).length) options.headers = headers;

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, options);
  } catch {
    throw new ApiError('Cannot reach the API. Check that the server is running, then try again.', 0);
  }

  const data = await response.json().catch(() => null);

  // A stale/expired CSRF cookie is rare, but recover once instead of asking the
  // user to reload the whole SPA.
  if (response.status === 403 && unsafe && retry && /csrf token/i.test(data?.error?.message || '')) {
    await csrfToken({ refresh: true });
    return request(path, { method: verb, body, formData, retry: false });
  }

  if (!response.ok) {
    const error = data?.error;
    throw new ApiError(
      error?.message || `Request failed (${response.status}).`,
      response.status,
      error?.fields || null
    );
  }

  return data ?? {};
}

export const authApi = {
  register: (payload) => request('/auth/register', { method: 'POST', body: payload }),
  login: (payload) => request('/auth/login', { method: 'POST', body: payload }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),
  updatePassword: (payload) => request('/auth/update-password', { method: 'POST', body: payload }),
  updateUsername: (payload) => request('/auth/update-username', { method: 'POST', body: payload }),
};

export const productApi = {
  list: ({ q = '', category = '', limit = 24, offset = 0, sort = '', sale = false, minPrice = null, maxPrice = null } = {}) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category) params.set('category', category);
    if (sort) params.set('sort', sort);
    if (sale) params.set('sale', '1');
    if (minPrice !== null && minPrice !== undefined && minPrice !== '') params.set('min_price', String(minPrice));
    if (maxPrice !== null && maxPrice !== undefined && maxPrice !== '') params.set('max_price', String(maxPrice));
    params.set('limit', String(limit));
    params.set('offset', String(offset));
    return request(`/products?${params.toString()}`);
  },
  stats: () => request('/catalog/stats'),
  get: (id) => request(`/products/${encodeURIComponent(id)}`),
  create: (payload) => request('/products/create', { method: 'POST', body: payload }),
  update: (payload) => request('/products/update', { method: 'POST', body: payload }),
  remove: (id) => request('/products/delete', { method: 'POST', body: { id } }),
  uploadImage: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return request('/products/upload-image', { method: 'POST', formData });
  },
  suggest: (q, limit = 6) => {
    const params = new URLSearchParams({ q, limit: String(limit) });
    return request(`/products/suggest?${params.toString()}`);
  },
  reviews: (id) => request(`/products/${encodeURIComponent(id)}/reviews`),
  addReview: (id, payload) => request(`/products/${encodeURIComponent(id)}/reviews`, { method: 'POST', body: payload }),
};

export const discountApi = {
  active: () => request('/deals/active'),
  products: () => request('/deals/products'),
  adminList: () => request('/admin/discounts'),
  create: (payload) => request('/admin/discounts', { method: 'POST', body: payload }),
  update: (payload) => request('/admin/discounts/update', { method: 'POST', body: payload }),
  remove: (id) => request('/admin/discounts/delete', { method: 'POST', body: { id } }),
};

export const voucherApi = {
  available: () => request('/vouchers/available'),
  mine: () => request('/vouchers/mine'),
  claim: (code) => request('/vouchers/claim', { method: 'POST', body: { code } }),
  preview: (payload) => request('/vouchers/preview', { method: 'POST', body: payload }),
  adminList: () => request('/admin/vouchers'),
  create: (payload) => request('/admin/vouchers', { method: 'POST', body: payload }),
  update: (payload) => request('/admin/vouchers/update', { method: 'POST', body: payload }),
  remove: (id) => request('/admin/vouchers/delete', { method: 'POST', body: { id } }),
};

export const walletApi = {
  get: () => request('/wallet'),
  topup: (amountVnd, note) => request('/wallet/topup', { method: 'POST', body: { amount_vnd: amountVnd, note } }),
  topupStatus: (id) => request(`/wallet/topup/${encodeURIComponent(id)}/status`),
  adminList: () => request('/admin/wallets'),
  adminTopups: () => request('/admin/wallet-topups'),
  approveTopup: (id) => request('/admin/wallet-topups/approve', { method: 'POST', body: { id } }),
  rejectTopup: (id) => request('/admin/wallet-topups/reject', { method: 'POST', body: { id } }),
  adjust: (payload) => request('/admin/wallet/adjust', { method: 'POST', body: payload }),
  adminPaymentSettings: () => request('/admin/payment-settings'),
  updatePaymentSettings: (payload) => request('/admin/payment-settings/update', { method: 'POST', body: payload }),
};

export const creditsApi = {
  get: () => request('/credits'),
  rewards: () => request('/credits/rewards'),
  redeem: (rewardId) => request('/credits/redeem', { method: 'POST', body: { reward_id: rewardId } }),
  adminRewards: () => request('/admin/credit-rewards'),
  createReward: (payload) => request('/admin/credit-rewards', { method: 'POST', body: payload }),
  updateReward: (payload) => request('/admin/credit-rewards/update', { method: 'POST', body: payload }),
  removeReward: (id) => request('/admin/credit-rewards/delete', { method: 'POST', body: { id } }),
  adminList: () => request('/admin/credits'),
  adjust: (payload) => request('/admin/credits/adjust', { method: 'POST', body: payload }),
};

export const notificationApi = {
  list: (limit = 50) => request(`/notifications?limit=${encodeURIComponent(limit)}`),
  unreadCount: () => request('/notifications/unread-count'),
  markRead: (id) => request(`/notifications/${encodeURIComponent(id)}/read`, { method: 'POST', body: {} }),
  markAllRead: () => request('/notifications/read-all', { method: 'POST', body: {} }),
};

export const emailApi = {
  status: () => request('/email/status'),
  request: (email) => request('/email/request', { method: 'POST', body: { email } }),
  confirm: (code) => request('/email/confirm', { method: 'POST', body: { code } }),
};

export const profileApi = {
  update: (payload) => request('/auth/profile', { method: 'PATCH', body: payload }),
  phoneRequest: (phone) => request('/phone/request', { method: 'POST', body: { phone } }),
  phoneConfirm: (code) => request('/phone/confirm', { method: 'POST', body: { code } }),
  preferences: () => request('/profile/preferences'),
  updatePreferences: (payload) => request('/profile/preferences', { method: 'PATCH', body: payload }),
  addresses: () => request('/addresses'),
  createAddress: (payload) => request('/addresses', { method: 'POST', body: payload }),
  updateAddress: (id, payload) => request(`/addresses/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  deleteAddress: (id) => request(`/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

export const membershipApi = {
  me: () => request('/membership/me'),
  plans: () => request('/membership/plans'),
  subscribe: (planId) => request('/membership/subscribe', { method: 'POST', body: { plan_id: planId } }),
  adminSettings: () => request('/admin/membership/settings'),
  updateSettings: (payload) => request('/admin/membership/settings', { method: 'POST', body: payload }),
  adminStats: () => request('/admin/membership/stats'),
  adminPlans: () => request('/admin/vip-plans'),
  createPlan: (payload) => request('/admin/vip-plans', { method: 'POST', body: payload }),
  updatePlan: (payload) => request('/admin/vip-plans/update', { method: 'POST', body: payload }),
  removePlan: (id) => request('/admin/vip-plans/delete', { method: 'POST', body: { id } }),
};

export const jobsApi = {
  status: () => request('/admin/jobs/status'),
  run: (job = 'all') => request('/admin/jobs/run', { method: 'POST', body: { job } }),
};

export const wishlistApi = {
  list: () => request('/wishlist'),
  sync: (ids) => request('/wishlist/sync', { method: 'POST', body: { ids } }),
  add: (productId) => request('/wishlist', { method: 'POST', body: { product_id: productId } }),
  remove: (productId) => request(`/wishlist/${encodeURIComponent(productId)}`, { method: 'DELETE' }),
};

export const analyticsApi = {
  get: (days = 14) => request(`/admin/analytics?days=${encodeURIComponent(days)}`),
};

export const categoryApi = {
  list: () => request('/categories'),
  create: (payload) => request('/categories/create', { method: 'POST', body: payload }),
  update: (payload) => request('/categories/update', { method: 'POST', body: payload }),
  remove: (id) => request('/categories/delete', { method: 'POST', body: { id } }),
};

export const newsletterApi = {
  subscribe: (email) => request('/newsletter', { method: 'POST', body: { email } }),
};

export const orderApi = {
  create: (payload) => request('/orders', { method: 'POST', body: payload }),
  list: ({ limit = 20, offset = 0 } = {}) => {
    const params = new URLSearchParams();
    params.set('limit', String(limit));
    params.set('offset', String(offset));
    return request(`/orders?${params.toString()}`);
  },
  get: (id) => request(`/orders/${encodeURIComponent(id)}`),
  stats: (months = 6) => request(`/orders/stats?months=${encodeURIComponent(months)}`),
  statsByDays: (days = 30) => request(`/orders/stats?days=${encodeURIComponent(days)}`),
  adminList: ({ limit = 50, offset = 0, status = '', search = '' } = {}) => {
    const params = new URLSearchParams();
    params.set('limit', String(limit));
    params.set('offset', String(offset));
    if (status) params.set('status', status);
    if (search) params.set('search', search);
    return request(`/admin/orders?${params.toString()}`);
  },
  adminUpdate: (id, payload) =>
    request(`/admin/orders/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
};

export const accountApi = {
  list: ({ q = '' } = {}) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    const query = params.toString();
    return request(`/accounts${query ? `?${query}` : ''}`);
  },
  update: (payload) => request('/accounts/update', { method: 'POST', body: payload }),
};
