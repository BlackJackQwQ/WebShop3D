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
  list: ({ q = '', category = '', limit = 24, offset = 0 } = {}) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category) params.set('category', category);
    params.set('limit', String(limit));
    params.set('offset', String(offset));
    return request(`/products?${params.toString()}`);
  },
  get: (id) => request(`/products/${encodeURIComponent(id)}`),
  create: (payload) => request('/products/create', { method: 'POST', body: payload }),
  update: (payload) => request('/products/update', { method: 'POST', body: payload }),
  remove: (id) => request('/products/delete', { method: 'POST', body: { id } }),
  uploadImage: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return request('/products/upload-image', { method: 'POST', formData });
  },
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
