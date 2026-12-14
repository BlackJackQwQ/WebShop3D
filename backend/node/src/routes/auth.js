import express from 'express';
import { accountRepo } from '../models/index.js';
import {
  route, sendJson, fail, body, field, byteLength, isValidEmail,
} from '../http.js';
import {
  USERNAME_PATTERN, mapAccount, fetchAccount, hashPassword, verifyPassword,
} from '../auth.js';
import { config } from '../config.js';
import { createRateLimiter, clientIp, identifierKey } from '../rate-limit.js';
import { verifyGoogleCredential } from '../google.js';

const loginIpLimiter = createRateLimiter({
  windowMs: config.rateLimit.login.windowMs,
  max: config.rateLimit.login.ipMax,
  enabled: config.rateLimit.enabled,
  message: 'Too many login attempts. Please try again later.',
});

const loginAccountLimiter = createRateLimiter({
  windowMs: config.rateLimit.login.windowMs,
  max: config.rateLimit.login.accountMax,
  enabled: config.rateLimit.enabled,
  message: 'Too many failed login attempts for this account. Please try again later.',
});

const registerLimiter = createRateLimiter({
  windowMs: config.rateLimit.register.windowMs,
  max: config.rateLimit.register.max,
  enabled: config.rateLimit.enabled,
  message: 'Too many sign-up attempts. Please try again later.',
});

const googleLimiter = createRateLimiter({
  windowMs: config.rateLimit.google.windowMs,
  max: config.rateLimit.google.max,
  enabled: config.rateLimit.enabled,
  message: 'Too many sign-in attempts. Please try again later.',
});

const accountLimiter = createRateLimiter({
  windowMs: config.rateLimit.account.windowMs,
  max: config.rateLimit.account.max,
  enabled: config.rateLimit.enabled,
  message: 'Too many profile changes. Please try again later.',
});

function authIpKey(req) {
  return `auth-ip:${clientIp(req)}`;
}

function validPassword(value) {
  return byteLength(value) >= 8 && /[A-Za-z]/.test(String(value)) && /\d/.test(String(value));
}

export function authRouter() {
  const router = express.Router();

  router.post('/auth/register', route(async (req, res) => {
    const data = await body(req);
    const ipKey = authIpKey(req);
    registerLimiter.check(ipKey, res);
    registerLimiter.hit(ipKey);

    const username = field(data, 'username');
    const email = field(data, 'email');
    const password = data.password === undefined || data.password === null ? '' : String(data.password);
    const firstName = field(data, 'first_name');
    const lastName = field(data, 'last_name');

    const fields = {};
    if (!USERNAME_PATTERN.test(username)) {
      fields.username = '3-50 characters: letters, numbers, dot, dash or underscore.';
    }
    if (email === '' || byteLength(email) > 100 || !isValidEmail(email)) {
      fields.email = 'Enter a valid email address.';
    }
    if (!validPassword(password)) {
      fields.password = 'Use at least 8 characters with a letter and a number.';
    }
    if (Array.from(firstName).length > 50) fields.first_name = 'Max 50 characters.';
    if (Array.from(lastName).length > 50) fields.last_name = 'Max 50 characters.';
    if (Object.keys(fields).length) {
      fail('Please fix the highlighted fields.', 422, fields);
    }

    const existing = await accountRepo.findConflict(username, email);
    if (existing) {
      const conflict = {};
      if (String(existing.username).toLowerCase() === username.toLowerCase()) {
        conflict.username = 'That username is already taken.';
      }
      if (String(existing.email).toLowerCase() === email.toLowerCase()) {
        conflict.email = 'That email is already registered.';
      }
      fail('This account already exists.', 409, Object.keys(conflict).length ? conflict : null);
    }

    let result;
    try {
      result = await accountRepo.create({
        username,
        email,
        passwordHash: await hashPassword(password),
        firstName: firstName !== '' ? firstName : null,
        lastName: lastName !== '' ? lastName : null,
      });
    } catch (error) {
      if (error?.code === 'ER_DUP_ENTRY') fail('Username or email already exists.', 409);
      throw error;
    }

    const id = Number(result.insertId);
    await req.startSession(id);
    sendJson(res, { user: await fetchAccount(id) }, 201);
  }));

  router.post('/auth/login', route(async (req, res) => {
    const data = await body(req);
    const identifier = field(data, 'identifier');
    const password = data.password === undefined || data.password === null ? '' : String(data.password);

    // Throttle before touching the database: one bucket per client IP (stops
    // spraying) and one per identifier (stops guessing a single account).
    const ipKey = authIpKey(req);
    const accountKey = identifierKey(identifier);
    loginIpLimiter.check(ipKey, res);
    if (accountKey) loginAccountLimiter.check(accountKey);

    const fields = {};
    if (identifier === '') fields.identifier = 'Enter your username or email.';
    if (password === '') fields.password = 'Enter your password.';
    if (Object.keys(fields).length) fail('Please fix the highlighted fields.', 422, fields);

    const account = await accountRepo.findForLogin(identifier);
    if (!account || !(await verifyPassword(password, account.password_hash))) {
      loginIpLimiter.hit(ipKey);
      if (accountKey) loginAccountLimiter.hit(accountKey);
      fail('Incorrect username/email or password.', 401);
    }
    if (!Number(account.is_active)) {
      loginIpLimiter.hit(ipKey);
      if (accountKey) loginAccountLimiter.hit(accountKey);
      fail('This account has been deactivated.', 403);
    }

    if (accountKey) loginAccountLimiter.reset(accountKey);
    await accountRepo.touchLastLogin(account.id);
    req.accountId = Number(account.id);
    // Set the flag before regenerating so the server-side session TTL matches
    // the 30-day cookie PHP issued for "remember me".
    req.remember = Boolean(data.remember);
    await req.regenerateSession();

    sendJson(res, { user: await fetchAccount(Number(account.id)) });
  }));

  router.post('/auth/logout', route(async (req, res) => {
    await req.clearSession();
    sendJson(res, { ok: true });
  }));

  router.get('/auth/me', route(async (req, res) => {
    if (req.accountId === null || req.accountId === undefined) fail('Not signed in.', 401);
    const user = await fetchAccount(req.accountId);
    if (!user.is_active) fail('This account has been deactivated.', 403);
    sendJson(res, { user });
  }));

  // Issues/refreshes the readable double-submit cookie used by the frontend.
  // The token is random, not secret: the cookie must be readable by JS, and the
  // server only needs to see the same value in the header and the cookie.
  router.get('/auth/csrf', route(async (req, res) => {
    sendJson(res, { csrf_token: req.csrfToken });
  }));

  router.post('/auth/update-password', route(async (req, res) => {
    const data = await body(req);
    const current = data.current_password === undefined || data.current_password === null ? '' : String(data.current_password);
    const password = data.password === undefined || data.password === null ? '' : String(data.password);
    const confirm = data.confirm === undefined || data.confirm === null ? '' : String(data.confirm);

    if (!validPassword(password)) {
      fail('Use at least 8 characters with a letter and a number.', 422, { password: 'Too weak.' });
    }
    if (password !== confirm) fail('Passwords do not match.', 422, { confirm: 'Passwords do not match.' });

    if (req.accountId === null || req.accountId === undefined) fail('Not authenticated.', 401);
    const acctKey = `acct:${req.accountId}`;
    accountLimiter.check(acctKey, res);
    accountLimiter.hit(acctKey);
    const row = await accountRepo.findPasswordHash(req.accountId);
    if (!row) fail('Account not found.', 404);

    if (row.password_hash && !(await verifyPassword(current, row.password_hash))) {
      fail('Current password is incorrect.', 422, { current_password: 'Incorrect password.' });
    }

    await accountRepo.setPasswordHash(req.accountId, await hashPassword(password));
    // Revoke other sessions so a stolen session cannot survive a password change.
    await req.revokeOtherSessions();
    sendJson(res, { updated: true });
  }));

  router.post('/auth/update-username', route(async (req, res) => {
    const data = await body(req);
    const username = data.username === undefined || data.username === null ? '' : String(data.username).trim();

    if (username === '' || byteLength(username) < 3 || byteLength(username) > 50) {
      fail('Username must be 3-50 characters.', 422);
    }
    if (!USERNAME_PATTERN.test(username)) {
      fail('Username may only contain letters, numbers, dots, underscores and dashes.', 422, { username: 'Use letters, numbers, . _ - only.' });
    }
    if (!req.accountId) fail('Not authenticated.', 401);
    const acctKey = `acct:${req.accountId}`;
    accountLimiter.check(acctKey, res);
    accountLimiter.hit(acctKey);

    const duplicate = await accountRepo.usernameTaken(username, req.accountId);
    if (duplicate) fail('Username already taken.', 409);

    await accountRepo.setUsername(req.accountId, username);
    sendJson(res, { updated: true });
  }));

  router.post('/auth/google', route(async (req, res) => {
    const data = await body(req);
    const ipKey = authIpKey(req);
    googleLimiter.check(ipKey, res);
    googleLimiter.hit(ipKey);

    // Only a Google-verified ID token is trusted. Client-supplied email/name
    // fields are ignored so an attacker cannot sign in as another user.
    const profile = await verifyGoogleCredential(data.credential);
    const email = profile.email;
    const firstName = profile.firstName;
    const lastName = profile.lastName;

    if (!isValidEmail(email) || byteLength(email) > 100) {
      fail('Invalid email from Google.', 422, { email: 'Invalid email.' });
    }

    const existing = await accountRepo.findByEmail(email);
    if (existing) {
      if (!Number(existing.is_active)) fail('This account has been deactivated.', 403);
      req.accountId = Number(existing.id);
      await req.regenerateSession();
      await accountRepo.touchLastLogin(existing.id);
      // Google already verified this email address.
      await accountRepo.markEmailVerified(existing.id);
      sendJson(res, {
        user: await fetchAccount(existing.id),
        needs_setup: !existing.password_hash,
      });
      return;
    }

    let username = email.toLowerCase().replace('@', '_').replace(/[^a-z0-9_]/g, '').slice(0, 50);
    if (username === '' || byteLength(username) < 3) {
      const maxRow = await accountRepo.maxId();
      username = `user_${Number(maxRow?.n ?? 0) + 1}`;
    }

    const base = username;
    let suffix = 1;
    while (await accountRepo.usernameExists(username)) {
      username = `${base}_${suffix}`;
      suffix += 1;
    }

    let result;
    try {
      result = await accountRepo.create({
        username,
        email,
        passwordHash: null,
        firstName: firstName !== '' ? firstName : null,
        lastName: lastName !== '' ? lastName : null,
        provider: 'google',
      });
    } catch (error) {
      if (error?.code === 'ER_DUP_ENTRY') fail('Username or email already exists.', 409);
      throw error;
    }

    const id = Number(result.insertId);
    await accountRepo.markEmailVerified(id);
    req.accountId = id;
    await req.regenerateSession();
    sendJson(res, { user: await fetchAccount(id), needs_setup: true }, 201);
  }));

  return router;
}
