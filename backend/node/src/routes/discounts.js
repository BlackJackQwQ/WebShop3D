import express from 'express';
import { discountRepo, productRepo, notificationRepo, wishlistRepo } from '../models/index.js';
import { getPreferences } from '../models/profile.js';
import { formatVnd } from '../money.js';
import { requireAdmin } from '../auth.js';
import { publish } from '../events.js';
import { computeDiscount } from '../discount.js';
import { moveProduct } from './products.js';
import { route, sendJson, fail, body, toInt } from '../http.js';

const TYPES = new Set(['percent', 'amount']);
const SCOPES = new Set(['all', 'category', 'product']);

function mapRule(row) {
  return {
    id: Number(row.id),
    name: row.name,
    type: row.type,
    scope_type: row.scope_type,
    scope_value: row.scope_value ?? null,
    value: Number(row.value || 0),
    max_discount: row.max_discount === null || row.max_discount === undefined ? null : Number(row.max_discount),
    min_subtotal: Number(row.min_subtotal || 0),
    starts_at: row.starts_at ?? null,
    ends_at: row.ends_at ?? null,
    is_active: Number(row.is_active ?? 1),
  };
}

function toDbDate(value) {
  if (value === null || value === undefined || value === '') return null;
  // Keep the admin's wall-clock time as-is (datetime-local has no zone):
  // converting through UTC shifted schedules by the server/browser offset.
  const str = String(value).trim().replace('T', ' ');
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(str)) return null;
  return str.length === 16 ? `${str}:00` : str;
}

function parseRule(data) {
  const name = String(data.name ?? '').trim();
  if (!name) fail('Discount name is required.', 422, { name: 'Give the discount a name.' });
  if (name.length > 120) fail('Discount name is too long.', 422, { name: 'Keep it under 120 characters.' });

  const type = String(data.type ?? 'percent').trim().toLowerCase();
  if (!TYPES.has(type)) fail('Invalid discount type.', 422, { type: 'Choose percent or amount.' });

  const scopeType = String(data.scope_type ?? data.scopeType ?? 'all').trim().toLowerCase();
  if (!SCOPES.has(scopeType)) fail('Invalid discount scope.', 422, { scope_type: 'Choose all, category or product.' });

  let scopeValue = data.scope_value ?? data.scopeValue ?? null;
  if (scopeType === 'all') {
    scopeValue = null;
  } else if (scopeType === 'category') {
    scopeValue = String(scopeValue ?? '').trim();
    if (!scopeValue) fail('Category discount needs a category.', 422, { scope_value: 'Pick a category.' });
    if (scopeValue.length > 120) fail('Category is too long.', 422, { scope_value: 'Keep it under 120 characters.' });
  } else {
    const productId = toInt(scopeValue);
    if (productId < 1) fail('Product discount needs a product.', 422, { scope_value: 'Pick a product id.' });
    scopeValue = String(productId);
  }

  const value = Number(data.value);
  if (!Number.isFinite(value) || value <= 0) fail('Discount value must be above zero.', 422, { value: 'Enter a value above zero.' });
  if (type === 'percent' && value > 90) fail('Percent discount cannot exceed 90.', 422, { value: 'Keep it at 90 or below.' });

  const minSubtotal = Number(data.min_subtotal ?? data.minSubtotal ?? 0);
  if (!Number.isFinite(minSubtotal) || minSubtotal < 0) fail('Minimum subtotal must be zero or more.', 422, { min_subtotal: 'Enter zero or more.' });

  const rawCap = data.max_discount ?? data.maxDiscount;
  const maxDiscount = rawCap === null || rawCap === undefined || rawCap === '' ? null : Number(rawCap);
  if (maxDiscount !== null && (!Number.isFinite(maxDiscount) || maxDiscount < 0)) {
    fail('Max discount must be zero or more.', 422, { max_discount: 'Enter zero or more, or leave blank.' });
  }

  return {
    name,
    type,
    scopeType,
    scopeValue,
    value,
    maxDiscount,
    minSubtotal,
    startsAt: toDbDate(data.starts_at ?? data.startsAt),
    endsAt: toDbDate(data.ends_at ?? data.endsAt),
    isActive: data.is_active === undefined && data.isActive === undefined ? true : Boolean(data.is_active ?? data.isActive),
  };
}

export function discountsRouter() {
  const router = express.Router();

  router.get('/deals/products', route(async (_req, res) => {
    const rules = await discountRepo.listActive();
    if (!rules.length) {
      sendJson(res, { items: [] });
      return;
    }

    const { rows } = await productRepo.search({ limit: 200, offset: 0, sort: 'featured' });
    const items = [];

    for (const row of rows) {
      const price = Number(row.price || 0);
      if (!(price > 0)) continue;
      const line = { productId: Number(row.id), category: row.category ?? null, lineTotal: price };
      const discount = computeDiscount([line], rules);
      if (!(discount > 0)) continue;

      const matchingEnds = rules
        .filter((rule) => computeDiscount([line], [rule]) > 0 && rule.ends_at)
        .map((rule) => String(rule.ends_at))
        .sort();
      const effectivePrice = Math.round((price - discount + Number.EPSILON) * 100) / 100;

      items.push({
        ...moveProduct(row),
        price: effectivePrice,
        compare_at_price: price,
        deal_discount: discount,
        deal_ends_at: matchingEnds[0] ?? null,
      });
    }

    items.sort((a, b) => {
      const aPct = a.compare_at_price > 0 ? a.deal_discount / a.compare_at_price : 0;
      const bPct = b.compare_at_price > 0 ? b.deal_discount / b.compare_at_price : 0;
      return bPct - aPct;
    });

    res.setHeader('Cache-Control', 'no-store');
    sendJson(res, { items: items.slice(0, 12) });
  }));

  router.get('/deals/active', route(async (_req, res) => {
    const rows = await discountRepo.listActive();
    res.setHeader('Cache-Control', 'no-store');
    sendJson(res, { items: rows.map(mapRule) });
  }));

  router.get('/admin/discounts', route(async (req, res) => {
    await requireAdmin(req);
    const rows = await discountRepo.listAll();
    sendJson(res, { items: rows.map(mapRule) });
  }));

  router.post('/admin/discounts', route(async (req, res) => {
    await requireAdmin(req);
    const payload = parseRule(await body(req));
    const result = await discountRepo.create(payload);
    const rule = mapRule(await discountRepo.findById(Number(result.insertId)));
    publish('public', 'deal.changed', { action: 'created', rule });

    if (rule.is_active) {
      const badge = rule.type === 'percent' ? `-${rule.value}%` : `-${formatVnd(rule.value)}`;
      const rows = await wishlistRepo.rowsMatchingRule(rule);
      const byAccount = new Map();
      for (const row of rows) {
        if (!byAccount.has(row.account_id)) byAccount.set(row.account_id, row);
      }
      for (const [accountId, row] of byAccount) {
        const prefs = await getPreferences(Number(accountId));
        if (prefs.promotion_alerts === false) continue;
        await notificationRepo.createNotification(Number(accountId), {
          type: 'wishlist.discount_started',
          titleKey: 'notifications.wishlistDiscount',
          vars: { title: row.name || rule.name, badge },
          link: `/product/${row.product_id}`,
          dedupeKey: `dealstart:${rule.id}`,
        });
      }
    }

    sendJson(res, { created: true, item: rule }, 201);
  }));

  router.post('/admin/discounts/update', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const id = toInt(data.id ?? 0);
    if (id < 1) fail('Invalid discount id.', 400);
    if (!(await discountRepo.findById(id))) fail('Discount not found.', 404);

    await discountRepo.update(id, parseRule(data));
    const rule = mapRule(await discountRepo.findById(id));
    publish('public', 'deal.changed', { action: 'updated', rule });
    sendJson(res, { updated: true, item: rule });
  }));

  router.post('/admin/discounts/delete', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const id = toInt(data.id ?? 0);
    if (id < 1) fail('Invalid discount id.', 400);
    if (!(await discountRepo.findById(id))) fail('Discount not found.', 404);

    await discountRepo.remove(id);
    publish('public', 'deal.changed', { action: 'deleted', id });
    sendJson(res, { deleted: true, id });
  }));

  return router;
}
