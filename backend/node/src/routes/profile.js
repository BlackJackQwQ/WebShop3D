import crypto from 'node:crypto';
import express from 'express';
import { accountRepo } from '../models/index.js';
import * as profileRepo from '../models/profile.js';
import { config } from '../config.js';
import { sendSmsCode } from '../sms.js';
import { notificationRepo } from '../models/index.js';
import { route, sendJson, fail, body, field, toInt } from '../http.js';

function requireAuth(req) {
  if (!req.accountId) fail('Not authenticated.', 401);
}

function parseAddress(data) {
  const text = (key, max, required = true) => {
    const value = field(data, key);
    if (required && !value) fail(`Address ${key} is required.`, 422, { [key]: 'Required.' });
    if (value.length > max) fail(`Address ${key} is too long.`, 422, { [key]: 'Too long.' });
    return value || null;
  };
  return {
    label: text('label', 40) || 'Home',
    fullName: text('full_name', 100) || '',
    line1: text('line1', 255),
    line2: text('line2', 255, false),
    city: text('city', 100),
    region: text('region', 100, false),
    postalCode: text('postal_code', 20, false),
    country: text('country', 100),
    isDefault: Boolean(data.is_default ?? data.isDefault),
  };
}

function normalizePhone(value) {
  return String(value ?? '').replace(/[\s()-]/g, '');
}

export function profileRouter() {
  const router = express.Router();

  router.patch('/auth/profile', route(async (req, res) => {
    requireAuth(req);
    const data = await body(req);
    const account = await accountRepo.findById(req.accountId);
    if (!account) fail('Account not found.', 404);

    const nicknameRaw = data.nickname === undefined ? account.nickname : String(data.nickname).trim();
    const firstRaw = data.first_name === undefined ? account.first_name : String(data.first_name).trim();
    const lastRaw = data.last_name === undefined ? account.last_name : String(data.last_name).trim();
    if (nicknameRaw && nicknameRaw.length > 30) fail('Nickname must be 30 characters or less.', 422, { nickname: 'Too long.' });
    if (firstRaw && firstRaw.length > 50) fail('First name is too long.', 422, { first_name: 'Too long.' });
    if (lastRaw && lastRaw.length > 50) fail('Last name is too long.', 422, { last_name: 'Too long.' });

    await accountRepo.updateProfile(req.accountId, {
      nickname: nicknameRaw || null,
      firstName: firstRaw || null,
      lastName: lastRaw || null,
    });
    sendJson(res, { updated: true });
  }));

  router.post('/phone/request', route(async (req, res) => {
    requireAuth(req);
    const data = await body(req).catch(() => ({}));
    const rawPhone = field(data, 'phone') || field(data, 'pending_phone');
    const phone = normalizePhone(rawPhone);
    if (!/^\+?\d{7,15}$/.test(phone)) {
      fail('Enter a valid phone number.', 422, { phone: 'Enter a valid phone number.' });
    }
    const conflict = await accountRepo.findByPhone(phone);
    if (conflict && Number(conflict.id) !== Number(req.accountId)) {
      fail('That phone number is already in use.', 409, { phone: 'That phone number is already in use.' });
    }
    const code = String(crypto.randomInt(100000, 1000000));
    await accountRepo.setPhoneVerification(req.accountId, phone, code);
    await sendSmsCode(phone, code);
    const response = { requested: true, phone };
    if (!config.isProduction) response.dev_code = code;
    sendJson(res, response);
  }));

  router.post('/phone/confirm', route(async (req, res) => {
    requireAuth(req);
    const data = await body(req);
    const code = String(data.code ?? '').trim();
    const account = await accountRepo.findById(req.accountId);
    if (!account) fail('Account not found.', 404);
    if (!account.phone_verification_code || String(account.phone_verification_code) !== code) {
      fail('That confirmation code is incorrect.', 422, { code: 'Incorrect code.' });
    }
    await accountRepo.markPhoneVerified(req.accountId);
    await notificationRepo.createNotification(req.accountId, {
      type: 'phone.verified',
      titleKey: 'notifications.phoneVerified',
      link: '/profile',
    });
    sendJson(res, { verified: true, phone: account.pending_phone || account.phone });
  }));

  router.get('/profile/preferences', route(async (req, res) => {
    requireAuth(req);
    const preferences = await profileRepo.getPreferences(req.accountId);
    sendJson(res, { preferences });
  }));

  router.patch('/profile/preferences', route(async (req, res) => {
    requireAuth(req);
    const data = await body(req);
    const current = await profileRepo.getPreferences(req.accountId);
    const next = { ...current };
    for (const key of ['email_notifications', 'order_receipts', 'promotion_alerts', 'stock_alerts']) {
      if (data[key] !== undefined) next[key] = Boolean(data[key]);
    }
    const preferences = await profileRepo.upsertPreferences(req.accountId, next);
    sendJson(res, { updated: true, preferences });
  }));

  router.get('/addresses', route(async (req, res) => {
    requireAuth(req);
    const rows = await profileRepo.listAddresses(req.accountId);
    sendJson(res, { items: rows.map(profileRepo.mapAddress) });
  }));

  router.post('/addresses', route(async (req, res) => {
    requireAuth(req);
    const address = parseAddress(await body(req));
    const id = await profileRepo.createAddress(req.accountId, address);
    const row = await profileRepo.findAddress(id, req.accountId);
    sendJson(res, { created: true, item: profileRepo.mapAddress(row) }, 201);
  }));

  router.patch('/addresses/:id', route(async (req, res) => {
    requireAuth(req);
    const id = toInt(req.params.id);
    if (id < 1 || !(await profileRepo.findAddress(id, req.accountId))) fail('Address not found.', 404);
    await profileRepo.updateAddress(id, req.accountId, parseAddress(await body(req)));
    const row = await profileRepo.findAddress(id, req.accountId);
    sendJson(res, { updated: true, item: profileRepo.mapAddress(row) });
  }));

  router.delete('/addresses/:id', route(async (req, res) => {
    requireAuth(req);
    const id = toInt(req.params.id);
    const result = await profileRepo.removeAddress(id, req.accountId);
    if (!result.affectedRows) fail('Address not found.', 404);
    sendJson(res, { deleted: true, id });
  }));

  return router;
}
