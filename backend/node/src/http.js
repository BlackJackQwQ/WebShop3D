export class ApiError extends Error {
  constructor(message, status = 400, fields = null, headers = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
    this.headers = headers;
  }
}

/** Throw the same JSON error envelope the PHP API produced. */
export function fail(message, status = 400, fields = null) {
  throw new ApiError(message, status, fields);
}

export function sendJson(res, data, status = 200) {
  // Routes may set their own Cache-Control (e.g. public catalog reads);
  // everything else stays no-store by default.
  if (!res.getHeader('Cache-Control')) res.setHeader('Cache-Control', 'no-store');
  res.status(status).type('application/json; charset=utf-8').json(data);
}

/** Wrap async handlers so rejected promises reach the central error handler. */
export const route = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

/** PHP field(): trim((string)($data[$key] ?? '')) */
export function field(data, key) {
  const value = data?.[key];
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

/** PHP strlen(): byte length, not character count. */
export function byteLength(value) {
  return Buffer.byteLength(String(value ?? ''), 'utf8');
}

/** PHP mb_strlen(): character count. */
export function charLength(value) {
  return Array.from(String(value ?? '')).length;
}

export function isNumeric(value) {
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value !== 'string' || value.trim() === '') return false;
  return Number.isFinite(Number(value));
}

/** Approximation of PHP FILTER_VALIDATE_EMAIL used by the original API. */
export function isValidEmail(value) {
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(String(value ?? ''));
}

const MAX_BODY_BYTES = 1024 * 1024; // 1 MB JSON payload cap

/** PHP body(): empty -> {}, non-JSON array -> 400. */
export async function body(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      fail('Request body is too large.', 413);
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (raw.trim() === '') return {};

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    fail('Request body must be valid JSON.', 400);
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    fail('Request body must be valid JSON.', 400);
  }
  return parsed;
}

/** PHP (int) cast of a possibly-missing value. */
export function toInt(value) {
  const n = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(n) ? n : 0;
}

/** CORS: local dev origins only, with credentials. */
export function corsMiddleware(req, res, next) {
  const origin = req.headers.origin || '';
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

let allowedOrigins = [];
export function setAllowedOrigins(origins) {
  allowedOrigins = origins;
}

/** True for the configured production origins and the local Vite dev server. */
export function isAllowedOrigin(origin) {
  if (!origin) return false;
  const isLocalhost = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  return isLocalhost || allowedOrigins.includes(origin);
}

export function errorMiddleware(error, _req, res, _next) {
  if (res.headersSent) return;
  if (error instanceof ApiError) {
    if (error.headers) {
      for (const [name, value] of Object.entries(error.headers)) {
        res.setHeader(name, value);
      }
    }
    const payload = { error: { message: error.message } };
    if (error.fields) payload.error.fields = error.fields;
    res.status(error.status).json(payload);
    return;
  }
  console.error('[api] unhandled error:', error?.stack || error);
  res.status(500).json({
    error: { message: 'Server error. Check the API log for details.' },
  });
}
