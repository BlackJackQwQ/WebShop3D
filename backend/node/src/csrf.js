import crypto from 'node:crypto';
import { config } from './config.js';
import { ApiError, isAllowedOrigin } from './http.js';
import { parseCookies, isSecure } from './session.js';

/**
 * Double-submit CSRF protection.
 *
 * A random token is stored in a readable (non-HttpOnly) cookie and must be
 * echoed in the X-CSRF-Token header for unsafe requests. Browsers enforce the
 * same-origin policy for the cookie, so a cross-site attacker cannot read it.
 * Origin/Referer are checked as a second, independent barrier.
 */

export const CSRF_COOKIE = 'webshop3d_csrf';
export const CSRF_HEADER = 'x-csrf-token';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const TOKEN_PATTERN = /^[a-f0-9]{64}$/;

function setCookie(res, req, token) {
  const parts = [
    `${CSRF_COOKIE}=${token}`,
    'Path=/',
    'SameSite=Lax',
    'Max-Age=86400',
  ];
  if (isSecure(req)) parts.push('Secure');
  res.append('Set-Cookie', parts.join('; '));
}

function tokensMatch(left, right) {
  if (!TOKEN_PATTERN.test(left) || !TOKEN_PATTERN.test(right)) return false;
  const a = Buffer.from(left, 'utf8');
  const b = Buffer.from(right, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function originOf(value) {
  if (!value) return '';
  try {
    return new URL(String(value)).origin;
  } catch {
    return '';
  }
}

export function csrfMiddleware(req, res, next) {
  const cookies = parseCookies(req.headers.cookie);
  const existing = cookies[CSRF_COOKIE];

  let token = existing;
  if (!token || !TOKEN_PATTERN.test(String(token))) {
    token = crypto.randomBytes(32).toString('hex');
    setCookie(res, req, token);
  }
  req.csrfToken = token;

  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  // Payment confirmation webhooks are server-to-server calls authenticated
  // by their own shared secret header, not browser CSRF tokens.
  if (req.url.startsWith('/payment-webhooks/')) {
    next();
    return;
  }

  const origin = req.headers.origin || '';
  const refererOrigin = originOf(req.headers.referer);
  const requestOrigin = origin || refererOrigin;

  if (requestOrigin && !isAllowedOrigin(requestOrigin)) {
    next(new ApiError('Cross-site request blocked.', 403));
    return;
  }

  // Browsers send Origin on cross-origin and most same-origin mutations, so
  // those always need the token. Non-browser clients (tests, curl, server-to-
  // server) without a session are left alone; authenticated requests always
  // need it because the session cookie proves a browser context exists.
  const hasSession = Boolean(cookies[config.session.name]);
  if (!hasSession && !origin) {
    next();
    return;
  }

  const headerToken = String(req.headers[CSRF_HEADER] || '');
  if (!tokensMatch(String(token), headerToken)) {
    next(new ApiError('Invalid or missing CSRF token.', 403));
    return;
  }

  next();
}
