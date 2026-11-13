const BASE_URL = '/api';

export class ApiError extends Error {
  constructor(message, status = 0, fields = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
  }
}

async function request(path, { method = 'GET', body } = {}) {
  let response;

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the API. Start the PHP server on port 8080, then try again.', 0);
  }

  const data = await response.json().catch(() => null);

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
  update: (payload) => request('/products/update', { method: 'POST', body: payload }),
};

export const newsletterApi = {
  subscribe: (email) => request('/newsletter', { method: 'POST', body: { email } }),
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
