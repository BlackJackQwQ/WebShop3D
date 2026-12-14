import crypto from 'node:crypto';
import express from 'express';
import { accountRepo } from '../models/index.js';
import { config } from '../config.js';
import { sendVerificationEmail } from '../mailer.js';
import { notificationRepo } from '../models/index.js';
import { route, sendJson, fail, body, field, isValidEmail } from '../http.js';

export function emailRouter() {
  const router = express.Router();

  router.get('/email/status', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    const account = await accountRepo.findById(req.accountId);
    if (!account) fail('Account not found.', 404);
    sendJson(res, {
      email: account.email || null,
      verified: Boolean(account.email_verified_at),
    });
  }));

  router.post('/email/request', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    const data = await body(req).catch(() => ({}));
    const account = await accountRepo.findById(req.accountId);
    if (!account) fail('Account not found.', 404);

    const provided = field(data, 'email').toLowerCase();
    const target = provided || String(account.email || '').toLowerCase();
    if (!target || !isValidEmail(target)) {
      fail('Enter a valid email address.', 422, { email: 'Enter a valid email address.' });
    }

    const conflict = await accountRepo.findByEmail(target);
    if (conflict && Number(conflict.id) !== Number(req.accountId)) {
      fail('That email already belongs to another account.', 409, { email: 'That email is already in use.' });
    }

    const code = String(crypto.randomInt(100000, 1000000));
    await accountRepo.setEmailVerification(req.accountId, target, code);
    await sendVerificationEmail(target, code);

    const response = { requested: true, email: target };
    // Local/dev convenience: surface the code so flows can be tested without
    // a configured mail provider. Never in production.
    if (!config.isProduction) response.dev_code = code;
    sendJson(res, response);
  }));

  router.post('/email/confirm', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    const data = await body(req);
    const code = String(data.code ?? '').trim();
    const account = await accountRepo.findById(req.accountId);
    if (!account) fail('Account not found.', 404);
    if (!account.email_verification_code || String(account.email_verification_code) !== code) {
      fail('That confirmation code is incorrect.', 422, { code: 'Incorrect code.' });
    }
    await accountRepo.markEmailVerified(req.accountId);
    await notificationRepo.createNotification(req.accountId, {
      type: 'email.verified',
      titleKey: 'notifications.emailVerified',
      link: '/profile',
    });
    sendJson(res, { verified: true, email: account.email });
  }));

  return router;
}
