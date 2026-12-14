import express from 'express';
import * as membershipRepo from '../models/membership.js';
import { notificationRepo } from '../models/index.js';
import { requireAdmin } from '../auth.js';
import { route, sendJson, fail, body, toInt } from '../http.js';

function mapPlan(row) {
  return {
    id: Number(row.id),
    title: row.title || '',
    price_usd: Number(row.price_usd || 0),
    price_vnd: Number(row.price_vnd || 0),
    duration_days: Number(row.duration_days || 30),
    bonus_multiplier: Number(row.bonus_multiplier || 0),
    is_active: Number(row.is_active ?? 1),
  };
}

function parsePlan(data) {
  const title = String(data.title ?? '').trim();
  if (!title) fail('Plan title is required.', 422, { title: 'Give the plan a title.' });
  const priceVnd = data.price_vnd !== undefined && data.price_vnd !== null
    ? Math.round(Number(data.price_vnd) / 1000) * 1000
    : Math.round((Number(data.price_usd ?? data.priceUsd ?? 0) * 26000) / 1000) * 1000;
  if (!Number.isFinite(priceVnd) || priceVnd < 0) fail('Plan price must be zero or more.', 422, { price_usd: 'Enter zero or more.' });
  const durationDays = Math.trunc(Number(data.duration_days ?? data.durationDays ?? 30));
  if (!(durationDays >= 1)) fail('Duration must be at least 1 day.', 422, { duration_days: 'Enter 1 or more days.' });
  const bonusMultiplier = Number(data.bonus_multiplier ?? data.bonusMultiplier ?? 1);
  if (!Number.isFinite(bonusMultiplier) || bonusMultiplier < 0) fail('Bonus multiplier must be zero or more.', 422, { bonus_multiplier: 'Enter zero or more.' });
  return {
    title,
    priceVnd,
    durationDays,
    bonusMultiplier,
    isActive: data.is_active === undefined && data.isActive === undefined ? true : Boolean(data.is_active ?? data.isActive),
  };
}

export function membershipRouter() {
  const router = express.Router();

  router.get('/membership/me', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    const membership = await membershipRepo.syncTier(req.accountId);
    const history = await membershipRepo.listTierHistory(req.accountId, 10);
    sendJson(res, {
      membership: {
        tier: membership.tier,
        multiplier: membership.multiplier,
        effective_multiplier: membership.effectiveMultiplier,
        spent_usd_30d: membership.spentUsd,
        spent_vnd_30d: membership.spentVnd,
        vnd_per_usd: membership.rate,
        next_tier: membership.nextTier ? {
          id: membership.nextTier.id,
          min_vnd: membership.nextTier.minVnd,
          remaining_vnd: Math.max(0, membership.nextTier.minVnd - membership.spentVnd),
        } : null,
        tiers: membership.tiers.map((tier) => ({
          id: tier.id, min_vnd: tier.minVnd, multiplier: tier.multiplier,
        })),
        subscription: membership.subscription,
      },
      history: history.map((row) => ({
        id: Number(row.id),
        from_tier: row.from_tier || null,
        to_tier: row.to_tier,
        spent_vnd: Number(row.spent_vnd || 0),
        created_at: row.created_at ?? null,
      })),
    });
  }));

  router.get('/membership/plans', route(async (_req, res) => {
    const rows = await membershipRepo.listPlans(true);
    sendJson(res, { items: rows.map(mapPlan) });
  }));

  router.post('/membership/subscribe', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    const data = await body(req);
    const planId = toInt(data.plan_id ?? data.planId ?? 0);
    if (planId < 1) fail('Invalid plan.', 422, { plan_id: 'Pick a plan.' });
    const plan = await membershipRepo.findPlan(planId);
    const subscription = await membershipRepo.buySubscription(req.accountId, planId);
    await notificationRepo.createNotification(req.accountId, {
      type: 'vip.subscribed',
      titleKey: 'notifications.vipSubscribed',
      vars: { title: plan?.title || '' },
      link: '/vip',
    });
    sendJson(res, {
      subscribed: true,
      subscription: {
        id: Number(subscription.id),
        plan_id: Number(subscription.plan_id),
        expires_at: subscription.expires_at ?? null,
      },
    }, 201);
  }));

  router.get('/admin/membership/settings', route(async (req, res) => {
    await requireAdmin(req);
    const settings = await membershipRepo.getSettings();
    sendJson(res, { settings });
  }));

  router.post('/admin/membership/settings', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const num = (key, fallback) => {
      const value = Number(data[key] ?? fallback);
      if (!Number.isFinite(value) || value < 0) fail(`${key} must be zero or more.`, 422);
      return value;
    };
    const settings = await membershipRepo.upsertSettings({
      silverVnd: num('silver_vnd', 1000000),
      goldVnd: num('gold_vnd', 2000000),
      diamondVnd: num('diamond_vnd', 5000000),
      multSilver: num('mult_silver', 1.5),
      multGold: num('mult_gold', 2),
      multDiamond: num('mult_diamond', 3),
      welcomeSilverVoucherId: data.welcome_silver_voucher_id ? toInt(data.welcome_silver_voucher_id) : null,
      welcomeGoldVoucherId: data.welcome_gold_voucher_id ? toInt(data.welcome_gold_voucher_id) : null,
      welcomeDiamondVoucherId: data.welcome_diamond_voucher_id ? toInt(data.welcome_diamond_voucher_id) : null,
    });
    sendJson(res, { updated: true, settings });
  }));

  router.get('/admin/membership/stats', route(async (req, res) => {
    await requireAdmin(req);
    const stats = await membershipRepo.adminStats();
    sendJson(res, { stats });
  }));

  router.get('/admin/vip-plans', route(async (req, res) => {
    await requireAdmin(req);
    const rows = await membershipRepo.listPlans(false);
    sendJson(res, { items: rows.map(mapPlan) });
  }));

  router.post('/admin/vip-plans', route(async (req, res) => {
    await requireAdmin(req);
    const payload = parsePlan(await body(req));
    const result = await membershipRepo.createPlan(payload);
    const plan = mapPlan(await membershipRepo.findPlan(Number(result.insertId)));
    sendJson(res, { created: true, item: plan }, 201);
  }));

  router.post('/admin/vip-plans/update', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const id = toInt(data.id ?? 0);
    if (id < 1 || !(await membershipRepo.findPlan(id))) fail('Plan not found.', 404);
    await membershipRepo.updatePlan(id, parsePlan(data));
    sendJson(res, { updated: true, item: mapPlan(await membershipRepo.findPlan(id)) });
  }));

  router.post('/admin/vip-plans/delete', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const id = toInt(data.id ?? 0);
    if (id < 1 || !(await membershipRepo.findPlan(id))) fail('Plan not found.', 404);
    const subs = await membershipRepo.countSubscriptions(id);
    if (Number(subs?.n || 0) > 0) fail('This plan has subscriptions and cannot be deleted. Turn it off instead.', 422);
    await membershipRepo.removePlan(id);
    sendJson(res, { deleted: true, id });
  }));

  return router;
}
