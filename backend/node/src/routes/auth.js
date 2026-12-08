import express from 'express';
import { execute, query, queryOne } from '../db.js';
import {
  route, sendJson, fail, body, field, byteLength, isValidEmail,
} from '../http.js';
import {
  USERNAME_PATTERN, mapAccount, fetchAccount, hashPassword, verifyPassword,
} from '../auth.js';

function validPassword(value) {
  return byteLength(value) >= 8 && /[A-Za-z]/.test(String(value)) && /\d/.test(String(value));
}

export function authRouter() {
  const router = express.Router();

  router.post('/auth/register', route(async (req, res) => {
    const data = await body(req);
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

    const existing = await queryOne('SELECT username, email FROM accounts WHERE username = ? OR email = ? LIMIT 1', [username, email]);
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
      result = await execute(
        `INSERT INTO accounts (username, email, password_hash, first_name, last_name, role, is_active)
         VALUES (?, ?, ?, ?, ?, 'user', 1)`,
        [username, email, await hashPassword(password), firstName !== '' ? firstName : null, lastName !== '' ? lastName : null]
      );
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

    const fields = {};
    if (identifier === '') fields.identifier = 'Enter your username or email.';
    if (password === '') fields.password = 'Enter your password.';
    if (Object.keys(fields).length) fail('Please fix the highlighted fields.', 422, fields);

    const account = await queryOne('SELECT * FROM accounts WHERE username = ? OR email = ? LIMIT 1', [identifier, identifier]);
    if (!account || !(await verifyPassword(password, account.password_hash))) {
      fail('Incorrect username/email or password.', 401);
    }
    if (!Number(account.is_active)) fail('This account has been deactivated.', 403);

    await execute('UPDATE accounts SET last_login = NOW() WHERE id = ?', [account.id]);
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
    const row = await queryOne('SELECT password_hash FROM accounts WHERE id = ? LIMIT 1', [req.accountId]);
    if (!row) fail('Account not found.', 404);

    if (row.password_hash && !(await verifyPassword(current, row.password_hash))) {
      fail('Current password is incorrect.', 422, { current_password: 'Incorrect password.' });
    }

    await execute('UPDATE accounts SET password_hash = ?, updated_at = NOW() WHERE id = ?', [
      await hashPassword(password),
      req.accountId,
    ]);
    sendJson(res, { updated: true });
  }));

  router.post('/auth/update-username', route(async (req, res) => {
    const data = await body(req);
    const username = data.username === undefined || data.username === null ? '' : String(data.username).trim();

    if (username === '' || byteLength(username) < 3 || byteLength(username) > 50) {
      fail('Username must be 3-50 characters.', 422);
    }
    if (!req.accountId) fail('Not authenticated.', 401);

    const duplicate = await queryOne('SELECT id FROM accounts WHERE username = ? AND id <> ? LIMIT 1', [username, req.accountId]);
    if (duplicate) fail('Username already taken.', 409);

    await execute('UPDATE accounts SET username = ?, updated_at = NOW() WHERE id = ?', [username, req.accountId]);
    sendJson(res, { updated: true });
  }));

  router.post('/auth/google', route(async (req, res) => {
    const data = await body(req);
    const email = field(data, 'email');
    const firstName = field(data, 'first_name');
    const lastName = field(data, 'last_name');

    if (email === '' || !isValidEmail(email)) {
      fail('Invalid email from Google.', 422, { email: 'Invalid email.' });
    }

    const existing = await queryOne('SELECT * FROM accounts WHERE email = ? LIMIT 1', [email]);
    if (existing) {
      req.accountId = Number(existing.id);
      await req.regenerateSession();
      await execute('UPDATE accounts SET last_login = NOW() WHERE id = ?', [existing.id]);
      sendJson(res, {
        user: mapAccount(existing),
        needs_setup: !existing.password_hash,
      });
      return;
    }

    let username = email.toLowerCase().replace('@', '_').replace(/[^a-z0-9_]/g, '').slice(0, 50);
    if (username === '' || byteLength(username) < 3) {
      const maxRow = await queryOne('SELECT MAX(id) AS n FROM accounts');
      username = `user_${Number(maxRow?.n ?? 0) + 1}`;
    }

    const base = username;
    let suffix = 1;
    while (await queryOne('SELECT id FROM accounts WHERE username = ? LIMIT 1', [username])) {
      username = `${base}_${suffix}`;
      suffix += 1;
    }

    let result;
    try {
      result = await execute(
        `INSERT INTO accounts (username, email, password_hash, first_name, last_name, role, is_active)
         VALUES (?, ?, NULL, ?, ?, 'user', 1)`,
        [username, email, firstName !== '' ? firstName : null, lastName !== '' ? lastName : null]
      );
    } catch (error) {
      if (error?.code === 'ER_DUP_ENTRY') fail('Username or email already exists.', 409);
      throw error;
    }

    const id = Number(result.insertId);
    req.accountId = id;
    await req.regenerateSession();
    sendJson(res, { user: await fetchAccount(id), needs_setup: true }, 201);
  }));

  return router;
}
