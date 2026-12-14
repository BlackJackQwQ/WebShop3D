import crypto from 'node:crypto';
import express from 'express';
import { walletRepo, notificationRepo, accountRepo } from '../models/index.js';
import { sendTopupCompletedEmail } from '../mailer.js';
import { formatVnd } from '../money.js';
import { requireAdmin } from '../auth.js';
import { publish } from '../events.js';
import { getSettings, upsertSettings, isVietQrEnabled } from '../models/paymentSettings.js';
import { buildVietQrPayload, VIETNAM_BANKS } from '../vietqr.js';
import { route, sendJson, fail, body, toInt } from '../http.js';

function mapTransaction(row) {
  return {
    id: Number(row.id),
    wallet_id: row.wallet_id === null || row.wallet_id === undefined ? null : Number(row.wallet_id),
    account_id: Number(row.account_id),
    order_id: row.order_id === null || row.order_id === undefined ? null : Number(row.order_id),
    type: row.type,
    amount: Number(row.amount || 0),
    balance_after: Number(row.balance_after || 0),
    status: row.status || 'completed',
    note: row.note || null,
    amount_vnd: row.amount_vnd === null || row.amount_vnd === undefined ? null : Number(row.amount_vnd),
    reference_code: row.reference_code || null,
    created_at: row.created_at ?? null,
  };
}

async function notifyTopupCompleted(accountId, transactionId) {
  const tx = await walletRepo.getTopupByIdForAccount(transactionId, accountId).catch(() => null);
  const amount = tx ? formatVnd(tx.amount) : '';
  await notificationRepo.createNotification(accountId, {
    type: 'wallet.topup_completed',
    titleKey: 'notifications.topupCompleted',
    vars: { amount },
    link: '/wallet',
  });
  const account = await accountRepo.findById(accountId).catch(() => null);
  if (account?.email && account.email_verified_at) {
    await sendTopupCompletedEmail(
      account.email,
      tx?.amount ?? 0,
      tx?.amount_vnd ?? null,
      tx?.reference_code ?? null,
    );
  }
}

function mapWallet(row) {
  return {
    id: Number(row.id),
    account_id: Number(row.account_id),
    balance: Number(row.balance || 0),
    ...(row.username !== undefined ? { username: row.username, email: row.email } : {}),
  };
}

export function walletRouter() {
  const router = express.Router();

  router.get('/wallet', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    const wallet = await walletRepo.getWallet(req.accountId);
    const limit = Math.min(100, Math.max(1, toInt(req.query.limit ?? 30)));
    const offset = Math.max(0, toInt(req.query.offset ?? 0));
    const rows = await walletRepo.listTransactions(req.accountId, limit, offset);
    sendJson(res, { wallet: mapWallet(wallet), transactions: rows.map(mapTransaction) });
  }));

  // Top-up flow: creates a pending request. When VietQR bank settings are
  // enabled, the response also carries a VietQR payload (VND amount + memo
  // reference code) the shopper scans with any Vietnamese banking app; an
  // admin then matches the transfer and approves the request.
  router.post('/wallet/topup', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    const data = await body(req);
    const settings = await getSettings();
    // Amounts are native VND (legacy `amount` USD callers are treated as VND).
    const rawAmount = data.amount_vnd !== undefined && data.amount_vnd !== null && data.amount_vnd !== ''
      ? Number(data.amount_vnd)
      : Number(data.amount ?? 0);
    const amount = Math.round(rawAmount / 1000) * 1000;
    const note = typeof data.note === 'string' && data.note.trim() ? data.note.trim().slice(0, 255) : null;
    const transactionId = await walletRepo.createTopupRequest(req.accountId, amount, note);

    const response = { requested: true, transaction_id: transactionId, amount, expires_in_seconds: 900 };
    if (isVietQrEnabled(settings)) {
      const amountVnd = amount;
      const referenceCode = `WS3D${transactionId}`;
      await walletRepo.attachTopupPayment(transactionId, amountVnd, referenceCode);
      response.amount_vnd = amountVnd;
      response.reference_code = referenceCode;
      response.qr_content = buildVietQrPayload({
        bankBin: settings.bank_bin,
        accountNumber: settings.account_number,
        accountName: settings.account_name,
        amountVnd,
        reference: referenceCode,
        city: settings.merchant_city,
      });
      response.bank = {
        name: settings.bank_name,
        bin: settings.bank_bin,
        account_number: settings.account_number,
        account_name: settings.account_name,
      };
    }

    publish('admin', 'wallet.topup_requested', { transactionId, accountId: req.accountId, amount });
    await notificationRepo.notifyAdmins({
      type: 'wallet.topup_requested',
      titleKey: 'notifications.topupRequested',
      vars: { amount: formatVnd(amount) },
      link: '/admin',
    });
    sendJson(res, response, 201);
  }));

  router.get('/wallet/topup/:id/status', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    const id = toInt(req.params.id);
    const row = await walletRepo.getTopupByIdForAccount(id, req.accountId);
    if (!row) fail('Top-up not found.', 404);
    const status = walletRepo.isTopupExpired(row) ? 'expired' : row.status;
    const wallet = await walletRepo.getWallet(req.accountId);
    sendJson(res, {
      id: Number(row.id),
      status,
      amount: Number(row.amount || 0),
      amount_vnd: row.amount_vnd === null || row.amount_vnd === undefined ? null : Number(row.amount_vnd),
      reference_code: row.reference_code || null,
      balance: wallet?.balance ?? 0,
    });
  }));

  // Realtime confirmation webhook: a bank gateway / forwarding script calls
  // this after detecting the incoming transfer. Authenticated by the shared
  // secret configured in Admin -> Wallets -> Bank transfer settings.
  // Accepts our generic format {reference_code, amount_vnd} and the SePay
  // format {content, transferAmount, transferType:'in', accountNumber}
  // (Casso sends a similar fields subset). The secret may arrive as
  // X-Webhook-Secret, X-Api-Key, or Authorization: Bearer <secret>.
  router.post('/payment-webhooks/vietqr', route(async (req, res) => {
    const settings = await getSettings();
    const authHeader = String(req.headers.authorization || '');
    const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
    const provided = String(req.headers['x-webhook-secret'] || req.headers['x-api-key'] || bearer || '');
    const expected = String(settings?.webhook_secret || '');
    const secretOk = expected.length > 0
      && provided.length === expected.length
      && crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
    if (!settings?.is_enabled || !secretOk) fail('Invalid webhook secret.', 401);

    const data = await body(req);

    // SePay forwards every incoming transfer on the linked account; only
    // credit ones whose memo carries our WS3D reference code.
    if (data.transferType !== undefined && String(data.transferType).toLowerCase() !== 'in') {
      sendJson(res, { ok: true, success: true, ignored: true, reason: 'outgoing_transfer' });
      return;
    }
    if (data.accountNumber && settings.account_number) {
      const normalize = (v) => String(v).replace(/\D/g, '').replace(/^0+/, '');
      if (normalize(data.accountNumber) !== normalize(settings.account_number)) {
        sendJson(res, { ok: true, success: true, ignored: true, reason: 'account_mismatch' });
        return;
      }
    }

    let referenceCode = String(data.reference_code ?? data.reference ?? '').trim();
    if (!referenceCode) {
      const content = String(data.content ?? data.memo ?? data.description ?? '');
      const match = content.match(/WS3D\d+/i);
      if (!match) {
        sendJson(res, { ok: true, success: true, ignored: true, reason: 'no_reference' });
        return;
      }
      referenceCode = match[0].toUpperCase();
    }

    const amountVnd = data.amount_vnd ?? data.transferAmount ?? data.amount;
    const result = await walletRepo.confirmTopupByReference(referenceCode, amountVnd);
    if (!result.already) {
      publish(`user:${result.accountId}`, 'wallet.topup_completed', {
        transactionId: result.transactionId,
        balance: result.balance,
      });
      publish(`user:${result.accountId}`, 'wallet.changed', { balance: result.balance });
      await notifyTopupCompleted(result.accountId, result.transactionId);
    }
    sendJson(res, { ok: true, success: true, status: result.already ? 'already_completed' : 'completed', balance: result.balance });
  }));

  router.get('/admin/payment-settings', route(async (req, res) => {
    await requireAdmin(req);
    const settings = await getSettings();
    sendJson(res, {
      settings: settings ?? {
        bank_bin: '', bank_name: '', account_number: '', account_name: '',
        merchant_city: 'HO CHI MINH', vnd_per_usd: 26000, is_enabled: false,
      },
      banks: VIETNAM_BANKS,
    });
  }));

  router.post('/admin/payment-settings/update', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const bankBin = String(data.bank_bin ?? data.bankBin ?? '').replace(/\D/g, '');
    const bankName = String(data.bank_name ?? data.bankName ?? '').trim().slice(0, 80);
    const accountNumber = String(data.account_number ?? data.accountNumber ?? '').replace(/[^\d]/g, '').slice(0, 32);
    const accountName = String(data.account_name ?? data.accountName ?? '').trim().slice(0, 120);
    const merchantCity = String(data.merchant_city ?? data.merchantCity ?? 'HO CHI MINH').trim().slice(0, 60) || 'HO CHI MINH';
    const vndPerUsd = Number(data.vnd_per_usd ?? data.vndPerUsd ?? 26000);
    const isEnabled = Boolean(data.is_enabled ?? data.isEnabled ?? false);
    if (isEnabled) {
      if (!/^\d{6}$/.test(bankBin)) fail('Pick a bank (6-digit BIN).', 422, { bank_bin: 'Pick a bank.' });
      if (!accountNumber) fail('Bank account number is required.', 422, { account_number: 'Enter the receiving account number.' });
      if (!accountName) fail('Account holder name is required.', 422, { account_name: 'Enter the account holder name.' });
      if (!Number.isFinite(vndPerUsd) || vndPerUsd <= 0) fail('Exchange rate must be above zero.', 422, { vnd_per_usd: 'Enter VND per USD above zero.' });
    }
    const existing = await getSettings();
    const webhookSecret = String(data.webhook_secret ?? data.webhookSecret ?? '')
      || existing?.webhook_secret
      || (isEnabled ? crypto.randomBytes(24).toString('hex') : '');
    const settings = await upsertSettings({
      bankBin, bankName, accountNumber, accountName, merchantCity,
      vndPerUsd: Number.isFinite(vndPerUsd) && vndPerUsd > 0 ? vndPerUsd : 26000,
      isEnabled,
      webhookSecret,
    });
    sendJson(res, { updated: true, settings });
  }));

  router.get('/admin/wallets', route(async (req, res) => {
    await requireAdmin(req);
    const rows = await walletRepo.listWallets();
    sendJson(res, {
      items: rows.map((row) => ({
        ...mapWallet(row),
        name: [row.first_name, row.last_name].filter(Boolean).join(' ') || row.username || '',
      })),
    });
  }));

  router.get('/admin/wallet-topups', route(async (req, res) => {
    await requireAdmin(req);
    const rows = await walletRepo.listPendingTopups();
    sendJson(res, {
      items: rows.map((row) => ({
        ...mapTransaction(row),
        username: row.username,
        email: row.email,
        name: [row.first_name, row.last_name].filter(Boolean).join(' ') || row.username || '',
      })),
    });
  }));

  router.post('/admin/wallet-topups/approve', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const id = toInt(data.id ?? data.transaction_id ?? 0);
    if (id < 1) fail('Invalid top-up id.', 400);
    const result = await walletRepo.approveTopupRequest(id, req.accountId);
    publish(`user:${result.accountId}`, 'wallet.topup_completed', {
      transactionId: result.transactionId,
      balance: result.balance,
    });
    publish(`user:${result.accountId}`, 'wallet.changed', { balance: result.balance });
    await notifyTopupCompleted(result.accountId, result.transactionId);
    sendJson(res, { approved: true, id, balance: result.balance });
  }));

  router.post('/admin/wallet-topups/reject', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const id = toInt(data.id ?? data.transaction_id ?? 0);
    if (id < 1) fail('Invalid top-up id.', 400);
    const result = await walletRepo.rejectTopupRequest(id, req.accountId);
    if (!result.affectedRows) fail('Top-up request not found or already handled.', 404);
    sendJson(res, { rejected: true, id });
  }));

  router.post('/admin/wallet/adjust', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const accountId = toInt(data.account_id ?? data.accountId ?? 0);
    const amount = Number(data.amount ?? 0);
    if (accountId < 1) fail('Invalid account.', 422, { account_id: 'Pick an account.' });
    if (!Number.isFinite(amount) || amount === 0) fail('Amount must not be zero.', 422, { amount: 'Enter a non-zero amount.' });
    const note = typeof data.note === 'string' && data.note.trim() ? data.note.trim().slice(0, 255) : 'Admin adjustment';
    const balance = await walletRepo.creditWallet(accountId, amount, {
      type: amount > 0 ? 'admin_credit' : 'admin_debit',
      note,
      createdBy: req.accountId,
    });
    publish(`user:${accountId}`, 'wallet.changed', { balance });
    sendJson(res, { adjusted: true, account_id: accountId, balance });
  }));

  return router;
}
