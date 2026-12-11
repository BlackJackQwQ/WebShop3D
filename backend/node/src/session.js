import crypto from 'node:crypto';
import { config } from './config.js';
import { sessionRepo } from './models/index.js';

const COOKIE = config.session.name;

export function parseCookies(header = '') {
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

export function isSecure(req) {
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

// Store only a hash of the session token in the DB (A02/Crypto Storage). The
// raw token stays in the HttpOnly cookie; a leaked DB dump cannot replay it.
function tokenHash(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

async function load(req) {
  const token = cookieValue(req);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const hash = tokenHash(token);
  const row = await sessionRepo.findById(hash);
  if (!row) return null;
  const expires = row.expires instanceof Date ? row.expires.getTime() : Date.parse(String(row.expires).replace(' ', 'T'));
  if (!Number.isFinite(expires) || expires <= Date.now()) {
    await sessionRepo.remove(hash);
    return null;
  }
  return { token, hash, accountId: Number(row.account_id), expires };
}

/** Replicate PHP's session_start() + session_regenerate_id() semantics. */
export async function sessionMiddleware(req, res, next) {
  try {
    const session = await load(req);

    req.accountId = session?.accountId ?? null;
    req.sessionId = session?.token ?? null;
    req.sessionTokenHash = session?.hash ?? null;
    req.remember = false;

    req.startSession = async (accountId, remember = false) => {
      const token = newId();
      const hash = tokenHash(token);
      const ttl = remember ? config.session.rememberSeconds : config.session.ttlSeconds;
      await sessionRepo.insertForAccount(hash, accountId, ttl);
      req.sessionId = token;
      req.sessionTokenHash = hash;
      req.accountId = Number(accountId);
      req.remember = Boolean(remember);
      setCookie(res, req, token, { maxAgeSeconds: remember ? ttl : null });
    };

    req.regenerateSession = async () => {
      const oldHash = req.sessionTokenHash;
      const token = newId();
      const hash = tokenHash(token);
      const ttl = req.remember ? config.session.rememberSeconds : config.session.ttlSeconds;
      if (oldHash) {
        await sessionRepo.replaceId(oldHash, hash, ttl);
      } else {
        await sessionRepo.insertNew(hash, req.accountId, ttl);
      }
      req.sessionId = token;
      req.sessionTokenHash = hash;
      setCookie(res, req, token, { maxAgeSeconds: req.remember ? ttl : null });
    };

    // PHP re-emits the cookie with a 30-day expiry when "remember" is set.
    req.setRemember = () => {
      req.remember = true;
      if (req.sessionId) {
        setCookie(res, req, req.sessionId, { maxAgeSeconds: config.session.rememberSeconds });
      }
    };

    req.clearSession = async () => {
      if (req.sessionTokenHash) {
        await sessionRepo.remove(req.sessionTokenHash);
      }
      req.sessionId = null;
      req.sessionTokenHash = null;
      req.accountId = null;
      req.remember = false;
      setCookie(res, req, '', { expireNow: true });
    };

    // Revoke every other session for this account (e.g. after a password change).
    req.revokeOtherSessions = async () => {
      if (!req.accountId) return;
      if (req.sessionTokenHash) {
        await sessionRepo.deleteOthersForAccount(req.accountId, req.sessionTokenHash);
      } else {
        await sessionRepo.deleteAllForAccount(req.accountId);
      }
    };

    next();
  } catch (error) {
    next(error);
  }
}

export async function pruneExpiredSessions() {
  await sessionRepo.pruneExpired();
}
