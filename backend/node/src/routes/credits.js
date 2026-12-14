import express from 'express';
import { creditRepo, voucherRepo, notificationRepo } from '../models/index.js';
import { requireAdmin } from '../auth.js';
import { publish } from '../events.js';
import { route, sendJson, fail, body, toInt } from '../http.js';

function mapReward(row) {
  return {
    id: Number(row.id),
    title: row.title || '',
    kind: row.kind,
    credit_cost: Number(row.credit_cost || 0),
    voucher_id: row.voucher_id === null || row.voucher_id === undefined ? null : Number(row.voucher_id),
    product_id: row.product_id === null || row.product_id === undefined ? null : Number(row.product_id),
    min_tier: row.min_tier || 'bronze',
    is_active: Number(row.is_active ?? 1),
    voucher: row.voucher_code ? {
      code: row.voucher_code,
      title: row.voucher_title || '',
      type: row.voucher_type,
      kind: row.voucher_kind,
      value: Number(row.voucher_value || 0),
      min_spend: Number(row.voucher_min_spend || 0),
    } : null,
    product: row.product_id ? {
      id: Number(row.product_id),
      name: row.product_name || '',
      price: Number(row.product_price || 0),
      image: row.product_image || null,
    } : null,
  };
}

function mapTransaction(row) {
  return {
    id: Number(row.id),
    account_id: Number(row.account_id),
    order_id: row.order_id === null || row.order_id === undefined ? null : Number(row.order_id),
    redemption_id: row.redemption_id === null || row.redemption_id === undefined ? null : Number(row.redemption_id),
    type: row.type,
    amount: Number(row.amount || 0),
    balance_after: Number(row.balance_after || 0),
    note: row.note || null,
    created_at: row.created_at ?? null,
  };
}

function mapRedemption(row) {
  return {
    id: Number(row.id),
    reward_id: Number(row.reward_id),
    title: row.reward_title || '',
    kind: row.kind,
    status: row.status,
    credits_spent: Number(row.credits_spent || 0),
    voucher_claim_id: row.voucher_claim_id === null || row.voucher_claim_id === undefined ? null : Number(row.voucher_claim_id),
    order_id: row.order_id === null || row.order_id === undefined ? null : Number(row.order_id),
    product: row.product_id ? {
      id: Number(row.product_id),
      name: row.product_name || '',
      price: Number(row.product_price || 0),
      image: row.product_image || null,
    } : null,
    voucher_code: row.voucher_code || null,
    created_at: row.created_at ?? null,
    used_at: row.used_at ?? null,
  };
}

function parseReward(data) {
  const title = String(data.title ?? '').trim();
  if (!title) fail('Reward title is required.', 422, { title: 'Give the reward a title.' });
  if (title.length > 120) fail('Reward title is too long.', 422, { title: 'Keep it under 120 characters.' });
  const kind = String(data.kind ?? 'voucher').trim().toLowerCase();
  if (!['voucher', 'freebie'].includes(kind)) fail('Invalid reward kind.', 422, { kind: 'Choose voucher or freebie.' });
  const creditCost = Math.trunc(Number(data.credit_cost ?? data.creditCost ?? 0));
  if (!Number.isFinite(creditCost) || creditCost < 1) {
    fail('Credit cost must be 1 or more.', 422, { credit_cost: 'Enter 1 or more credits.' });
  }
  let voucherId = null;
  let productId = null;
  if (kind === 'voucher') {
    voucherId = toInt(data.voucher_id ?? data.voucherId ?? 0);
    if (voucherId < 1) fail('Voucher reward needs a voucher.', 422, { voucher_id: 'Pick a voucher.' });
  } else {
    productId = toInt(data.product_id ?? data.productId ?? 0);
    if (productId < 1) fail('Freebie reward needs a product.', 422, { product_id: 'Pick a product.' });
  }
  const minTier = String(data.min_tier ?? data.minTier ?? 'bronze').trim().toLowerCase();
  if (!['bronze', 'silver', 'gold', 'diamond'].includes(minTier)) {
    fail('Invalid minimum tier.', 422, { min_tier: 'Choose bronze, silver, gold or diamond.' });
  }
  return {
    title,
    kind,
    creditCost,
    voucherId,
    productId,
    minTier,
    isActive: data.is_active === undefined && data.isActive === undefined ? true : Boolean(data.is_active ?? data.isActive),
  };
}

export function creditsRouter() {
  const router = express.Router();

  router.get('/credits', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    const credits = await creditRepo.getCredits(req.accountId);
    const [txRows, redemptionRows] = await Promise.all([
      creditRepo.listTransactions(req.accountId, 30, 0),
      creditRepo.listRedemptions(req.accountId),
    ]);
    sendJson(res, {
      credits: { balance: credits?.balance ?? 0 },
      transactions: txRows.map(mapTransaction),
      redemptions: redemptionRows.map(mapRedemption),
    });
  }));

  router.get('/credits/rewards', route(async (_req, res) => {
    const rows = await creditRepo.listRewards();
    res.setHeader('Cache-Control', 'no-store');
    sendJson(res, { items: rows.map(mapReward) });
  }));

  router.post('/credits/redeem', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    const data = await body(req);
    const rewardId = toInt(data.reward_id ?? data.rewardId ?? 0);
    if (rewardId < 1) fail('Invalid reward.', 422, { reward_id: 'Pick a reward.' });
    const reward = await creditRepo.findReward(rewardId);
    const result = await creditRepo.redeemReward(req.accountId, rewardId);
    publish(`user:${req.accountId}`, 'credits.changed', { balance: result.balance });
    await notificationRepo.createNotification(req.accountId, {
      type: 'credits.redeemed',
      titleKey: 'notifications.creditsRedeemed',
      vars: { title: reward?.title || '', cost: reward?.credit_cost ?? 0 },
      link: '/credits',
    });
    sendJson(res, { redeemed: true, ...result }, 201);
  }));

  router.get('/admin/credit-rewards', route(async (req, res) => {
    await requireAdmin(req);
    const rows = await creditRepo.listAllRewards();
    sendJson(res, { items: rows.map(mapReward) });
  }));

  router.post('/admin/credit-rewards', route(async (req, res) => {
    await requireAdmin(req);
    const payload = parseReward(await body(req));
    if (payload.voucherId && !(await voucherRepo.findById(payload.voucherId))) {
      fail('Linked voucher not found.', 422, { voucher_id: 'Pick an existing voucher.' });
    }
    const result = await creditRepo.createReward(payload);
    const reward = mapReward(await creditRepo.findReward(Number(result.insertId)));
    publish('public', 'credits.changed', { action: 'created' });
    sendJson(res, { created: true, item: reward }, 201);
  }));

  router.post('/admin/credit-rewards/update', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const id = toInt(data.id ?? 0);
    if (id < 1) fail('Invalid reward id.', 400);
    if (!(await creditRepo.findReward(id))) fail('Reward not found.', 404);
    await creditRepo.updateReward(id, parseReward(data));
    const reward = mapReward(await creditRepo.findReward(id));
    publish('public', 'credits.changed', { action: 'updated' });
    sendJson(res, { updated: true, item: reward });
  }));

  router.post('/admin/credit-rewards/delete', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const id = toInt(data.id ?? 0);
    if (id < 1) fail('Invalid reward id.', 400);
    if (!(await creditRepo.findReward(id))) fail('Reward not found.', 404);
    const redemptions = await creditRepo.countRedemptions(id);
    if (Number(redemptions?.n || 0) > 0) {
      fail('This reward has redemptions and cannot be deleted. Turn it off instead.', 422);
    }
    await creditRepo.removeReward(id);
    publish('public', 'credits.changed', { action: 'deleted', id });
    sendJson(res, { deleted: true, id });
  }));

  router.get('/admin/credits', route(async (req, res) => {
    await requireAdmin(req);
    const rows = await creditRepo.listCredits();
    sendJson(res, {
      items: rows.map((row) => ({
        id: Number(row.id),
        account_id: Number(row.account_id),
        balance: Number(row.balance || 0),
        username: row.username,
        email: row.email,
        name: [row.first_name, row.last_name].filter(Boolean).join(' ') || row.username || '',
      })),
    });
  }));

  router.post('/admin/credits/adjust', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const accountId = toInt(data.account_id ?? data.accountId ?? 0);
    const amount = Math.trunc(Number(data.amount ?? 0));
    if (accountId < 1) fail('Invalid account.', 422, { account_id: 'Pick an account.' });
    if (!Number.isFinite(amount) || amount === 0) fail('Amount must not be zero.', 422, { amount: 'Enter a non-zero amount.' });
    const note = typeof data.note === 'string' && data.note.trim() ? data.note.trim().slice(0, 255) : 'Admin credit adjustment';
    const balance = await creditRepo.adjustCredits(accountId, amount, note);
    publish(`user:${accountId}`, 'credits.changed', { balance });
    sendJson(res, { adjusted: true, account_id: accountId, balance });
  }));

  return router;
}
