import { ApiError } from './http.js';

/**
 * Small in-memory sliding-window rate limiter.
 *
 * The API runs as a single Node process per host, so a process-local limiter is
 * enough. It intentionally has no dependency: the cap is a handful of Map
 * operations and the counters reset on restart, which is acceptable for login
 * throttling (Nginx/fail2ban can add a network-level layer later).
 *
 * Usage:
 *   limiter.check(key, res);  // throws 429 when the key is over the limit
 *   limiter.hit(key);         // record an attempt/failure
 *   limiter.reset(key);       // clear a key after a successful login
 */

const MAX_KEYS = 20_000;

export function createRateLimiter({
  windowMs,
  max,
  message = 'Too many attempts. Please try again later.',
  enabled = true,
  now = Date.now,
}) {
  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    throw new Error('rate limiter: windowMs must be a positive number');
  }
  if (!Number.isFinite(max) || max <= 0) {
    throw new Error('rate limiter: max must be a positive number');
  }

  /** key -> ascending timestamps (ms) still inside the window */
  const hits = new Map();

  function recent(key, at) {
    const list = hits.get(key);
    if (!list || list.length === 0) return [];
    const cutoff = at - windowMs;
    let first = 0;
    while (first < list.length && list[first] <= cutoff) first += 1;
    if (first === 0) return list;
    if (first === list.length) {
      hits.delete(key);
      return [];
    }
    const fresh = list.slice(first);
    hits.set(key, fresh);
    return fresh;
  }

  function prune(at = now()) {
    for (const key of hits.keys()) recent(key, at);
    // Hard cap against memory exhaustion from random keys.
    while (hits.size > MAX_KEYS) {
      const oldest = hits.keys().next().value;
      hits.delete(oldest);
    }
  }

  function status(key) {
    const at = now();
    const list = recent(key, at);
    const retryAfter = list.length >= max
      ? Math.max(1, Math.ceil((list[0] + windowMs - at) / 1000))
      : 0;
    return {
      used: list.length,
      remaining: Math.max(0, max - list.length),
      retryAfter,
    };
  }

  return {
    windowMs,
    max,

    /** Throw a 429 (with Retry-After) when `key` has reached the limit. */
    check(key, res = null) {
      if (!enabled) return;
      // Opportunistic cleanup keeps the map bounded without a timer.
      if (hits.size > MAX_KEYS) prune();
      const { used, remaining, retryAfter } = status(key);
      if (res) {
        res.setHeader('RateLimit-Limit', String(max));
        res.setHeader('RateLimit-Remaining', String(remaining));
        if (retryAfter > 0) res.setHeader('RateLimit-Reset', String(retryAfter));
      }
      if (used >= max) {
        throw new ApiError(message, 429, null, {
          'Retry-After': String(Math.max(1, retryAfter)),
        });
      }
    },

    /** Record one attempt/failure for `key`. */
    hit(key) {
      if (!enabled) return;
      const at = now();
      const list = recent(key, at);
      list.push(at);
      hits.set(key, list);
    },

    /** Clear the counter for `key` (e.g. after a successful login). */
    reset(key) {
      if (!enabled) return;
      hits.delete(key);
    },

    /** Test/maintenance hook. */
    prune,
  };
}

/** Best-effort client IP (Express `trust proxy` handles X-Forwarded-For). */
export function clientIp(req) {
  const raw = req.ip || req.socket?.remoteAddress || 'unknown';
  return String(raw).slice(0, 64);
}

/** A login identifier is user-controlled; bound the key size. */
export function identifierKey(identifier) {
  const value = String(identifier ?? '').trim().toLowerCase();
  return value ? `id:${value.slice(0, 100)}` : '';
}
