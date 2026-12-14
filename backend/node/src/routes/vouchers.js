import express from 'express';
import { voucherRepo, discountRepo, productRepo, notificationRepo } from '../models/index.js';
import { requireAdmin } from '../auth.js';
import { publish } from '../events.js';
import { computeAutoDiscount } from '../discount.js';
import { evaluateDiscountVoucher, evaluateShippingVoucher, round2 } from '../vouchers.js';
import { route, sendJson, fail, body, toInt } from '../http.js';

const TYPES = new Set(['discount', 'shipping']);
const DISCOUNT_KINDS = new Set(['percent', 'amount']);
const SHIPPING_KINDS = new Set(['free', 'amount']);
const SCOPES = new Set(['all', 'category', 'product']);
const FREE_SHIPPING_THRESHOLD = 1300000;
const SHIPPING_FEE = 130000;

function toDbDate(value) {
  if (value === null || value === undefined || value === '') return null;
  const str = String(value).trim().replace('T', ' ');
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(str)) return null;
  return str.length === 16 ? `${str}:00` : str;
}

function mapVoucher(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    code: row.code,
    title: row.title || '',
    type: row.type,
    kind: row.kind,
    scope_type: row.scope_type,
    scope_value: row.scope_value ?? null,
    value: Number(row.value || 0),
    max_discount: row.max_discount === null || row.max_discount === undefined ? null : Number(row.max_discount),
    min_spend: Number(row.min_spend || 0),
    starts_at: row.starts_at ?? null,
    ends_at: row.ends_at ?? null,
    total_limit: row.total_limit === null || row.total_limit === undefined ? null : Number(row.total_limit),
    per_user_limit: Number(row.per_user_limit || 1),
    is_active: Number(row.is_active ?? 1),
    claimed_count: row.claimed_count === undefined ? undefined : Number(row.claimed_count || 0),
    used_count: row.used_count === undefined ? undefined : Number(row.used_count || 0),
  };
}

function windowError(voucher) {
  const now = Date.now();
  if (voucher.starts_at && new Date(String(voucher.starts_at).replace(' ', 'T')).getTime() > now) return 'voucher_not_started';
  if (voucher.ends_at && new Date(String(voucher.ends_at).replace(' ', 'T')).getTime() < now) return 'voucher_expired';
  return null;
}

function claimStatus(claim, voucher) {
  if (claim.status === 'used') return 'used';
  if (windowError(voucher)) return 'expired';
  if (Number(voucher?.voucher_active ?? voucher?.is_active ?? 1) !== 1) return 'expired';
  return 'claimed';
}

function mapClaim(row, accountId) {
  const voucherRow = {
    id: row.voucher_id,
    code: row.code,
    title: row.title,
    type: row.type,
    kind: row.kind,
    scope_type: row.scope_type,
    scope_value: row.scope_value,
    value: row.value,
    max_discount: row.max_discount,
    min_spend: row.min_spend,
    starts_at: row.starts_at,
    ends_at: row.ends_at,
    total_limit: row.total_limit,
    per_user_limit: row.per_user_limit,
    voucher_active: row.voucher_active,
    is_active: row.voucher_active,
  };
  return {
    id: Number(row.id),
    voucher_id: Number(row.voucher_id),
    account_id: accountId ? Number(accountId) : Number(row.account_id),
    order_id: row.order_id === null || row.order_id === undefined ? null : Number(row.order_id),
    status: claimStatus(row, voucherRow),
    discount_amount: Number(row.discount_amount || 0),
    shipping_discount: Number(row.shipping_discount || 0),
    claimed_at: row.claimed_at ?? null,
    used_at: row.used_at ?? null,
    voucher: mapVoucher(voucherRow),
  };
}

function parseVoucher(data) {
  const code = String(data.code ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) {
    fail('Voucher code must be 3–32 letters, numbers, dashes or underscores.', 422, { code: 'Use 3–32 characters: A–Z, 0–9, - or _.' });
  }
  const title = String(data.title ?? '').trim();
  if (!title) fail('Voucher title is required.', 422, { title: 'Give the voucher a title.' });
  if (title.length > 120) fail('Voucher title is too long.', 422, { title: 'Keep it under 120 characters.' });

  const type = String(data.type ?? 'discount').trim().toLowerCase();
  if (!TYPES.has(type)) fail('Invalid voucher type.', 422, { type: 'Choose discount or shipping.' });

  const kind = String(data.kind ?? (type === 'shipping' ? 'free' : 'percent')).trim().toLowerCase();
  if (type === 'discount' && !DISCOUNT_KINDS.has(kind)) fail('Invalid discount voucher kind.', 422, { kind: 'Choose percent or amount.' });
  if (type === 'shipping' && !SHIPPING_KINDS.has(kind)) fail('Invalid shipping voucher kind.', 422, { kind: 'Choose free shipping or an amount.' });

  let scopeType = 'all';
  let scopeValue = null;
  if (type === 'discount') {
    scopeType = String(data.scope_type ?? data.scopeType ?? 'all').trim().toLowerCase();
    if (!SCOPES.has(scopeType)) fail('Invalid voucher scope.', 422, { scope_type: 'Choose all, category or product.' });
    if (scopeType === 'category') {
      scopeValue = String(data.scope_value ?? data.scopeValue ?? '').trim();
      if (!scopeValue) fail('Category voucher needs a category.', 422, { scope_value: 'Pick a category.' });
    } else if (scopeType === 'product') {
      const pid = toInt(data.scope_value ?? data.scopeValue);
      if (pid < 1) fail('Product voucher needs a product.', 422, { scope_value: 'Pick a product.' });
      scopeValue = String(pid);
    }
  }

  const rawValue = Number(data.value ?? 0);
  let value = 0;
  if (type === 'discount') {
    if (!Number.isFinite(rawValue) || rawValue <= 0) fail('Voucher value must be above zero.', 422, { value: 'Enter a value above zero.' });
    if (kind === 'percent' && rawValue > 90) fail('Percent voucher cannot exceed 90.', 422, { value: 'Keep it at 90 or below.' });
    value = rawValue;
  } else if (kind === 'amount') {
    if (!Number.isFinite(rawValue) || rawValue <= 0) fail('Shipping voucher amount must be above zero.', 422, { value: 'Enter an amount above zero.' });
    value = rawValue;
  }

  const rawCap = data.max_discount ?? data.maxDiscount;
  const maxDiscount = rawCap === null || rawCap === undefined || rawCap === '' ? null : Number(rawCap);
  if (maxDiscount !== null && (!Number.isFinite(maxDiscount) || maxDiscount <= 0)) {
    fail('Max discount must be above zero.', 422, { max_discount: 'Enter above zero, or leave blank.' });
  }

  const minSpend = Number(data.min_spend ?? data.minSpend ?? 0);
  if (!Number.isFinite(minSpend) || minSpend < 0) fail('Minimum spend must be zero or more.', 422, { min_spend: 'Enter zero or more.' });

  const rawTotal = data.total_limit ?? data.totalLimit;
  const totalLimit = rawTotal === null || rawTotal === undefined || rawTotal === '' ? null : Math.floor(Number(rawTotal));
  if (totalLimit !== null && (!Number.isFinite(totalLimit) || totalLimit < 1)) {
    fail('Total limit must be 1 or more.', 422, { total_limit: 'Enter 1 or more, or leave blank for unlimited.' });
  }

  const perUserLimit = Math.max(1, Math.floor(Number(data.per_user_limit ?? data.perUserLimit ?? 1)) || 1);

  return {
    code,
    title,
    type,
    kind,
    scopeType,
    scopeValue,
    value,
    maxDiscount: type === 'discount' && kind === 'percent' ? maxDiscount : null,
    minSpend,
    startsAt: toDbDate(data.starts_at ?? data.startsAt),
    endsAt: toDbDate(data.ends_at ?? data.endsAt),
    totalLimit,
    perUserLimit,
    isActive: data.is_active === undefined && data.isActive === undefined ? true : Boolean(data.is_active ?? data.isActive),
  };
}

async function resolveClaim(accountId, claimId, code) {
  if (claimId) {
    const claim = await voucherRepo.findClaimForAccount(toInt(claimId), accountId);
    if (!claim) return { error: 'voucher_not_claimed' };
    const voucher = await voucherRepo.findById(claim.voucher_id);
    return { claim, voucher };
  }
  if (code) {
    const voucher = await voucherRepo.findByCode(code);
    if (!voucher) return { error: 'voucher_not_found' };
    const claims = await voucherRepo.listClaimsForAccount(accountId);
    const claim = claims.find((row) => Number(row.voucher_id) === Number(voucher.id) && row.status === 'claimed');
    if (!claim) return { claim: null, voucher, error: 'voucher_not_claimed' };
    return { claim, voucher };
  }
  return { claim: null, voucher: null };
}

async function buildLines(itemsInput) {
  if (!Array.isArray(itemsInput) || itemsInput.length === 0) {
    fail('Add at least one product.', 422, { items: 'Your cart is empty.' });
  }
  const lines = [];
  for (const raw of itemsInput.slice(0, 50)) {
    const productId = toInt(raw?.product_id ?? raw?.id);
    const quantity = Math.min(99, Math.max(1, Math.floor(Number(raw?.quantity ?? 1)) || 1));
    if (productId < 1) continue;
    const product = await productRepo.findDetail(productId);
    if (!product) continue;
    const unitPrice = Number(product.price || 0);
    lines.push({
      productId,
      quantity,
      category: product.category ?? null,
      unitPrice: round2(unitPrice),
      lineTotal: round2(unitPrice * quantity),
    });
  }
  return lines;
}

export function vouchersRouter() {
  const router = express.Router();

  router.get('/vouchers/available', route(async (req, res) => {
    const rows = await voucherRepo.listClaimable();
    let mine = [];
    if (req.accountId) {
      const claims = await voucherRepo.listClaimsForAccount(req.accountId);
      mine = claims.map((row) => mapClaim(row, req.accountId));
    }
    const items = rows.map((row) => {
      const voucher = mapVoucher(row);
      const userClaims = mine.filter((claim) => claim.voucher_id === voucher.id).length;
      return {
        ...voucher,
        remaining: voucher.total_limit === null ? null : Math.max(0, voucher.total_limit - voucher.claimed_count),
        user_claims: userClaims,
        claimable: voucher.total_limit === null || voucher.claimed_count < voucher.total_limit
          ? userClaims < voucher.per_user_limit
          : false,
      };
    });
    res.setHeader('Cache-Control', 'no-store');
    sendJson(res, { items });
  }));

  router.get('/vouchers/mine', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    const rows = await voucherRepo.listClaimsForAccount(req.accountId);
    sendJson(res, { items: rows.map((row) => mapClaim(row, req.accountId)) });
  }));

  router.post('/vouchers/claim', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    const data = await body(req);
    const code = String(data.code ?? '').trim().toUpperCase();
    if (!code) fail('Voucher code is required.', 422, { code: 'Enter a voucher code.' });
    const voucher = await voucherRepo.findByCode(code);
    if (!voucher) fail('Voucher not found.', 404, { code: 'voucher_not_found' });
    if (Number(voucher.is_active) !== 1) fail('This voucher is not available.', 422, { code: 'voucher_inactive' });
    const win = windowError(voucher);
    if (win) fail('This voucher cannot be claimed now.', 422, { code: win });

    const userCount = await voucherRepo.countUserClaims(voucher.id, req.accountId);
    if (Number(userCount?.n || 0) >= Number(voucher.per_user_limit || 1)) {
      fail('You have already claimed this voucher.', 422, { code: 'voucher_already_claimed' });
    }
    if (voucher.total_limit !== null && voucher.total_limit !== undefined) {
      const total = await voucherRepo.countClaims(voucher.id);
      if (Number(total?.n || 0) >= Number(voucher.total_limit)) {
        fail('This voucher has run out.', 422, { code: 'voucher_exhausted' });
      }
    }

    const result = await voucherRepo.createClaim(voucher.id, req.accountId);
    const claimRow = await voucherRepo.findClaim(Number(result.insertId));
    const mine = await voucherRepo.listClaimsForAccount(req.accountId);
    const mapped = mine.find((row) => Number(row.id) === Number(claimRow.id));
    const claim = mapped ? mapClaim(mapped, req.accountId) : { id: Number(claimRow.id), voucher_id: voucher.id, voucher: mapVoucher(voucher) };
    publish(`user:${req.accountId}`, 'voucher.claimed', { claimId: claim.id, code: voucher.code });
    await notificationRepo.createNotification(req.accountId, {
      type: 'voucher.claimed',
      titleKey: 'notifications.voucherClaimed',
      vars: { code: voucher.code },
      link: '/vouchers',
    });
    sendJson(res, { claimed: true, claim }, 201);
  }));

  router.post('/vouchers/preview', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    const data = await body(req);
    const lines = await buildLines(data.items);
    const subtotal = round2(lines.reduce((sum, line) => sum + line.lineTotal, 0));
    const rules = await discountRepo.listActive();
    const auto = computeAutoDiscount(lines, rules);
    const remaining = round2(subtotal - auto.total);
    const baseShipping = subtotal >= FREE_SHIPPING_THRESHOLD || subtotal <= 0 ? 0 : SHIPPING_FEE;

    const voucherErrors = {};
    let discountVoucher = null;
    let discountAmount = 0;
    let discountClaimId = null;

    const dRes = await resolveClaim(req.accountId, data.discount_claim_id, data.discount_code);
    if (data.discount_claim_id || data.discount_code) {
      if (dRes.error) {
        voucherErrors.discount = dRes.error;
      } else if (dRes.claim?.status !== 'claimed') {
        voucherErrors.discount = 'voucher_not_claimed';
      } else {
        discountVoucher = dRes.voucher;
        discountClaimId = Number(dRes.claim.id);
        const win = windowError(discountVoucher);
        if (win) voucherErrors.discount = win;
        else {
          const evaluated = evaluateDiscountVoucher(discountVoucher, lines, { subtotal, remaining });
          if (evaluated.error) voucherErrors.discount = evaluated.error;
          else discountAmount = evaluated.amount;
        }
      }
      if (dRes.voucher && !discountVoucher) discountVoucher = dRes.voucher;
    }

    let shippingVoucher = null;
    let shippingDiscount = 0;
    let shippingClaimId = null;
    const sRes = await resolveClaim(req.accountId, data.shipping_claim_id, data.shipping_code);
    if (data.shipping_claim_id || data.shipping_code) {
      if (sRes.error) {
        voucherErrors.shipping = sRes.error;
      } else if (sRes.claim?.status !== 'claimed') {
        voucherErrors.shipping = 'voucher_not_claimed';
      } else {
        shippingVoucher = sRes.voucher;
        shippingClaimId = Number(sRes.claim.id);
        const win = windowError(shippingVoucher);
        if (win) voucherErrors.shipping = win;
        else {
          const evaluated = evaluateShippingVoucher(shippingVoucher, { subtotal, shippingFee: baseShipping });
          if (evaluated.error) voucherErrors.shipping = evaluated.error;
          else shippingDiscount = evaluated.amount;
        }
      }
      if (sRes.voucher && !shippingVoucher) shippingVoucher = sRes.voucher;
    }

    const shippingFee = round2(baseShipping - shippingDiscount);
    const total = round2(subtotal - auto.total - discountAmount + shippingFee);

    sendJson(res, {
      subtotal,
      auto_discount: auto.total,
      voucher_discount: discountAmount,
      discount: round2(auto.total + discountAmount),
      shipping_fee: baseShipping,
      shipping_discount: shippingDiscount,
      shipping: shippingFee,
      total,
      discount_voucher: discountVoucher ? mapVoucher(discountVoucher) : null,
      shipping_voucher: shippingVoucher ? mapVoucher(shippingVoucher) : null,
      discount_claim_id: discountClaimId,
      shipping_claim_id: shippingClaimId,
      voucher_errors: voucherErrors,
    });
  }));

  router.get('/admin/vouchers', route(async (req, res) => {
    await requireAdmin(req);
    const rows = await voucherRepo.listAll();
    const items = [];
    for (const row of rows) {
      const claimed = await voucherRepo.countClaims(row.id);
      items.push({ ...mapVoucher(row), claimed_count: Number(claimed?.n || 0) });
    }
    sendJson(res, { items });
  }));

  router.post('/admin/vouchers', route(async (req, res) => {
    await requireAdmin(req);
    const payload = parseVoucher(await body(req));
    if (await voucherRepo.findByCode(payload.code)) {
      fail('A voucher with this code already exists.', 422, { code: 'That code is already in use.' });
    }
    const result = await voucherRepo.create(payload);
    const voucher = mapVoucher(await voucherRepo.findById(Number(result.insertId)));
    publish('public', 'voucher.changed', { action: 'created', voucher });
    sendJson(res, { created: true, item: voucher }, 201);
  }));

  router.post('/admin/vouchers/update', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const id = toInt(data.id ?? 0);
    if (id < 1) fail('Invalid voucher id.', 400);
    const existing = await voucherRepo.findById(id);
    if (!existing) fail('Voucher not found.', 404);
    const payload = parseVoucher(data);
    const clash = await voucherRepo.findByCode(payload.code);
    if (clash && Number(clash.id) !== id) {
      fail('A voucher with this code already exists.', 422, { code: 'That code is already in use.' });
    }
    await voucherRepo.update(id, payload);
    const voucher = mapVoucher(await voucherRepo.findById(id));
    publish('public', 'voucher.changed', { action: 'updated', voucher });
    sendJson(res, { updated: true, item: voucher });
  }));

  router.post('/admin/vouchers/delete', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const id = toInt(data.id ?? 0);
    if (id < 1) fail('Invalid voucher id.', 400);
    const existing = await voucherRepo.findById(id);
    if (!existing) fail('Voucher not found.', 404);
    const claimed = await voucherRepo.countClaims(id);
    if (Number(claimed?.n || 0) > 0) {
      fail('This voucher has claims and cannot be deleted. Turn it off instead.', 422);
    }
    await voucherRepo.remove(id);
    publish('public', 'voucher.changed', { action: 'deleted', id });
    sendJson(res, { deleted: true, id });
  }));

  return router;
}
