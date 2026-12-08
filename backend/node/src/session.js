import crypto from 'node:crypto';
import { config } from './config.js';
import { query, queryOne, execute } from './db.js';

const COOKIE = config.session.name;

function parseCookies(header = '') {
  const result = {};
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const name = part.slice(0, index).trim();
    if (!name) continue;
    let value = part.slice(index + 1).trim();
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    result[name] = value;
  }
  return result;
}

function cookieValue(req) {
  return parseCookies(req.headers.cookie)[COOKIE] ?? null;
}

function isSecure(req) {
  const forwarded = req.headers['x-forwarded-proto'];
  if (typeof forwarded === 'string' && forwarded.split(',')[0].trim() === 'https') return true;
  return Boolean(req.secure || req.socket?.encrypted);
}

function setCookie(res, req, value, { maxAgeSeconds = null, expireNow = false } = {}) {
  const parts = [
    `${COOKIE}=${value}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (isSecure(req)) parts.push('Secure');
  if (expireNow) {
    parts.push('Expires=Thu, 01 Jan 1970 00:00:00 GMT', 'Max-Age=0');
  } else if (maxAgeSeconds !== null) {
    parts.push(`Max-Age=${maxAgeSeconds}`);
  }
  res.append('Set-Cookie', parts.join('; '));
}

function newId() {
  return crypto.randomBytes(32).toString('hex');
}

async function load(req) {
  const id = cookieValue(req);
  if (!id || !/^[a-f0-9]{64}$/.test(id)) return null;
  const row = await queryOne(
    'SELECT id, account_id, expires FROM node_sessions WHERE id = ? LIMIT 1',
    [id]
  );
  if (!row) return null;
  const expires = row.expires instanceof Date ? row.expires.getTime() : Date.parse(String(row.expires).replace(' ', 'T'));
  if (!Number.isFinite(expires) || expires <= Date.now()) {
    await execute('DELETE FROM node_sessions WHERE id = ?', [id]);
    return null;
  }
  return { id: row.id, accountId: Number(row.account_id), expires };
}

/** Replicate PHP's session_start() + session_regenerate_id() semantics. */
export async function sessionMiddleware(req, res, next) {
  try {
    const session = await load(req);

    req.accountId = session?.accountId ?? null;
    req.sessionId = session?.id ?? null;
    req.remember = false;

    req.startSession = async (accountId, remember = false) => {
      const id = newId();
      const ttl = remember ? config.session.rememberSeconds : config.session.ttlSeconds;
      await execute(
        `INSERT INTO node_sessions (id, account_id, expires) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND))
         ON DUPLICATE KEY UPDATE account_id = VALUES(account_id), expires = VALUES(expires)`,
        [id, accountId, ttl]
      );
      req.sessionId = id;
      req.accountId = Number(accountId);
      req.remember = Boolean(remember);
      setCookie(res, req, id, { maxAgeSeconds: remember ? ttl : null });
    };

    req.regenerateSession = async () => {
      const oldId = req.sessionId;
      const id = newId();
      const ttl = req.remember ? config.session.rememberSeconds : config.session.ttlSeconds;
      if (oldId) {
        await execute(
          `UPDATE node_sessions SET id = ?, expires = DATE_ADD(NOW(), INTERVAL ? SECOND) WHERE id = ?`,
          [id, ttl, oldId]
        );
      } else {
        await execute(
          `INSERT INTO node_sessions (id, account_id, expires) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND))`,
          [id, req.accountId, ttl]
        );
      }
      req.sessionId = id;
      setCookie(res, req, id, { maxAgeSeconds: req.remember ? ttl : null });
    };

    // PHP re-emits the cookie with a 30-day expiry when "remember" is set.
    req.setRemember = () => {
      req.remember = true;
      if (req.sessionId) {
        setCookie(res, req, req.sessionId, { maxAgeSeconds: config.session.rememberSeconds });
      }
    };

    req.clearSession = async () => {
      if (req.sessionId) {
        await execute('DELETE FROM node_sessions WHERE id = ?', [req.sessionId]);
      }
      req.sessionId = null;
      req.accountId = null;
      req.remember = false;
      setCookie(res, req, '', { expireNow: true });
    };

    next();
  } catch (error) {
    next(error);
  }
}

export async function pruneExpiredSessions() {
  await query('DELETE FROM node_sessions WHERE expires < NOW()');
}
