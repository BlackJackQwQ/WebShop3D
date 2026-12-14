import { execute, query, queryOne, withTransaction } from '../db.js';
import { fail } from '../http.js';
import { applyDelta } from './wallet.js';
import { createNotification } from './notification.js';

export const TIER_IDS = ['bronze', 'silver', 'gold', 'diamond'];
export const tierRank = (tier) => Math.max(0, TIER_IDS.indexOf(tier || 'bronze'));

const DEFAULT_SETTINGS = {
  silver_vnd: 1000000,
  gold_vnd: 2000000,
  diamond_vnd: 5000000,
  mult_silver: 1.5,
  mult_gold: 2.0,
  mult_diamond: 3.0,
  welcome_silver_voucher_id: null,
  welcome_gold_voucher_id: null,
  welcome_diamond_voucher_id: null,
};

export async function getSettings() {
  const row = await queryOne('SELECT * FROM membership_settings WHERE id = 1 LIMIT 1');
  if (!row) return { ...DEFAULT_SETTINGS };
  return {
    silver_vnd: Number(row.silver_vnd ?? DEFAULT_SETTINGS.silver_vnd),
    gold_vnd: Number(row.gold_vnd ?? DEFAULT_SETTINGS.gold_vnd),
    diamond_vnd: Number(row.diamond_vnd ?? DEFAULT_SETTINGS.diamond_vnd),
    mult_silver: Number(row.mult_silver ?? DEFAULT_SETTINGS.mult_silver),
    mult_gold: Number(row.mult_gold ?? DEFAULT_SETTINGS.mult_gold),
    mult_diamond: Number(row.mult_diamond ?? DEFAULT_SETTINGS.mult_diamond),
    welcome_silver_voucher_id: row.welcome_silver_voucher_id ?? null,
    welcome_gold_voucher_id: row.welcome_gold_voucher_id ?? null,
    welcome_diamond_voucher_id: row.welcome_diamond_voucher_id ?? null,
  };
}

export async function upsertSettings(settings) {
  await execute(
    `INSERT INTO membership_settings
       (id, silver_vnd, gold_vnd, diamond_vnd, mult_silver, mult_gold, mult_diamond,
        welcome_silver_voucher_id, welcome_gold_voucher_id, welcome_diamond_voucher_id)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       silver_vnd = VALUES(silver_vnd), gold_vnd = VALUES(gold_vnd), diamond_vnd = VALUES(diamond_vnd),
       mult_silver = VALUES(mult_silver), mult_gold = VALUES(mult_gold), mult_diamond = VALUES(mult_diamond),
       welcome_silver_voucher_id = VALUES(welcome_silver_voucher_id),
       welcome_gold_voucher_id = VALUES(welcome_gold_voucher_id),
       welcome_diamond_voucher_id = VALUES(welcome_diamond_voucher_id)`,
    [
      settings.silverVnd, settings.goldVnd, settings.diamondVnd,
      settings.multSilver, settings.multGold, settings.multDiamond,
      settings.welcomeSilverVoucherId, settings.welcomeGoldVoucherId, settings.welcomeDiamondVoucherId,
    ],
  );
  return getSettings();
}

export function tiersForSettings(settings) {
  return [
    { id: 'bronze', rank: 0, minVnd: 0, multiplier: 1 },
    { id: 'silver', rank: 1, minVnd: settings.silver_vnd, multiplier: settings.mult_silver },
    { id: 'gold', rank: 2, minVnd: settings.gold_vnd, multiplier: settings.mult_gold },
    { id: 'diamond', rank: 3, minVnd: settings.diamond_vnd, multiplier: settings.mult_diamond },
  ];
}

export function tierForSpend(spentVnd, settings) {
  const tiers = tiersForSettings(settings);
  let current = tiers[0];
  for (const tier of tiers) {
    if (spentVnd >= tier.minVnd) current = tier;
  }
  const next = tiers[current.rank + 1] ?? null;
  return { ...current, tiers, next };
}

async function runSelect(executor, sql, params) {
  if (executor && typeof executor.execute === 'function') {
    const [rows] = await executor.execute(sql, params);
    return rows;
  }
  return query(sql, params);
}

export async function spendLast30Days(accountId, executor = null) {
  const rows = await runSelect(
    executor,
    `SELECT COALESCE(SUM(total_amount), 0) AS spent
       FROM orders
      WHERE account_id = ? AND status <> 'cancelled'
        AND created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)`,
    [accountId],
  );
  return Number(rows?.[0]?.spent || 0);
}

export async function getActiveSubscription(accountId, executor = null) {
  const rows = await runSelect(
    executor,
    `SELECT s.*, p.title AS plan_title, p.bonus_multiplier
       FROM user_subscriptions s
       JOIN vip_plans p ON p.id = s.plan_id
      WHERE s.account_id = ? AND s.status = 'active' AND s.expires_at > NOW()
      ORDER BY s.expires_at DESC LIMIT 1`,
    [accountId],
  );
  return rows?.[0] ?? null;
}

/** Compute tier + effective earn multiplier (tier mult + VIP bonus). */
export async function computeMembership(accountId, executor = null) {
  const settings = await getSettings();
  const rate = 26000; // legacy reference for the USD-equivalent field below
  const spentVnd = Math.round(await spendLast30Days(accountId, executor));
  const spentUsd = Math.round((spentVnd / rate) * 100) / 100;
  const tierInfo = tierForSpend(spentVnd, settings);
  const subscription = await getActiveSubscription(accountId, executor);
  const vipBonus = subscription ? Number(subscription.bonus_multiplier || 0) : 0;
  return {
    settings,
    rate,
    spentUsd: Math.round(spentUsd * 100) / 100,
    spentVnd,
    tier: tierInfo.id,
    tierRank: tierInfo.rank,
    multiplier: tierInfo.multiplier,
    nextTier: tierInfo.next,
    tiers: tierInfo.tiers,
    subscription: subscription ? {
      id: Number(subscription.id),
      plan_id: Number(subscription.plan_id),
      title: subscription.plan_title || '',
      bonus_multiplier: Number(subscription.bonus_multiplier || 0),
      expires_at: subscription.expires_at ?? null,
    } : null,
    effectiveMultiplier: Math.round((tierInfo.multiplier + vipBonus) * 10) / 10,
  };
}

/**
 * Lazily sync the stored tier: record history, notify on change, and grant
 * the welcome voucher on upgrade (when configured). First sight is silent.
 */
export async function syncTier(accountId) {
  const membership = await computeMembership(accountId);
  const row = await queryOne('SELECT last_tier FROM accounts WHERE id = ? LIMIT 1', [accountId]);
  const stored = row?.last_tier || null;
  if (!stored) {
    await execute('UPDATE accounts SET last_tier = ? WHERE id = ?', [membership.tier, accountId]);
    return membership;
  }
  if (stored === membership.tier) return membership;

  const upgraded = tierRank(membership.tier) > tierRank(stored);
  await execute(
    `INSERT INTO membership_tier_changes (account_id, from_tier, to_tier, spent_vnd) VALUES (?, ?, ?, ?)`,
    [accountId, stored, membership.tier, membership.spentVnd],
  );
  await execute('UPDATE accounts SET last_tier = ? WHERE id = ?', [membership.tier, accountId]);

  if (upgraded) {
    const voucherId = {
      silver: membership.settings.welcome_silver_voucher_id,
      gold: membership.settings.welcome_gold_voucher_id,
      diamond: membership.settings.welcome_diamond_voucher_id,
    }[membership.tier];
    if (voucherId) {
      await execute(
        `INSERT INTO voucher_claims (voucher_id, account_id, status) VALUES (?, ?, 'claimed')`,
        [voucherId, accountId],
      ).catch(() => {});
    }
  }

  await createNotification(accountId, {
    type: upgraded ? 'membership.upgraded' : 'membership.downgraded',
    titleKey: upgraded ? 'notifications.tierUpgraded' : 'notifications.tierDowngraded',
    vars: { fromTier: stored, toTier: membership.tier },
    link: '/vip',
  });
  return membership;
}

export function listTierHistory(accountId, limit = 10) {
  return query(
    'SELECT * FROM membership_tier_changes WHERE account_id = ? ORDER BY id DESC LIMIT ?',
    [accountId, limit],
  );
}

export function listPlans(activeOnly = false) {
  return query(
    `SELECT * FROM vip_plans ${activeOnly ? 'WHERE is_active = 1' : ''} ORDER BY price_usd ASC, id ASC`,
  );
}

export function findPlan(id) {
  return queryOne('SELECT * FROM vip_plans WHERE id = ? LIMIT 1', [id]);
}

export function createPlan(payload) {
  return execute(
    `INSERT INTO vip_plans (title, price_usd, price_vnd, duration_days, bonus_multiplier, is_active)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [payload.title, Math.round((payload.priceVnd / 26000) * 100) / 100, payload.priceVnd, payload.durationDays, payload.bonusMultiplier, payload.isActive ? 1 : 0],
  );
}

export function updatePlan(id, payload) {
  return execute(
    `UPDATE vip_plans SET title = ?, price_usd = ?, price_vnd = ?, duration_days = ?, bonus_multiplier = ?, is_active = ? WHERE id = ?`,
    [payload.title, Math.round((payload.priceVnd / 26000) * 100) / 100, payload.priceVnd, payload.durationDays, payload.bonusMultiplier, payload.isActive ? 1 : 0, id],
  );
}

export function removePlan(id) {
  return execute('DELETE FROM vip_plans WHERE id = ?', [id]);
}

export function countSubscriptions(planId) {
  return queryOne('SELECT COUNT(*) AS n FROM user_subscriptions WHERE plan_id = ?', [planId]);
}

/** Buy/extend a VIP subscription, charged to the wallet balance. */
export function buySubscription(accountId, planId) {
  return withTransaction(async (connection) => {
    const [planRows] = await connection.execute('SELECT * FROM vip_plans WHERE id = ? LIMIT 1 FOR UPDATE', [planId]);
    const plan = planRows[0] ?? null;
    if (!plan) fail('Plan not found.', 404);
    if (Number(plan.is_active) !== 1) fail('This plan is not available.', 422);

    const price = Number(plan.price_vnd || 0);
    if (price > 0) {
      await applyDelta(connection, accountId, -price, {
        type: 'payment',
        note: `VIP subscription: ${plan.title}`,
      });
    }

    const [subRows] = await connection.execute(
      `SELECT id, expires_at FROM user_subscriptions
        WHERE account_id = ? AND status = 'active' AND expires_at > NOW()
        ORDER BY expires_at DESC LIMIT 1 FOR UPDATE`,
      [accountId],
    );
    const current = subRows[0] ?? null;
    let subscriptionId;
    if (current) {
      await connection.execute(
        'UPDATE user_subscriptions SET expires_at = DATE_ADD(expires_at, INTERVAL ? DAY) WHERE id = ?',
        [Number(plan.duration_days || 30), current.id],
      );
      subscriptionId = Number(current.id);
    } else {
      const [inserted] = await connection.execute(
        `INSERT INTO user_subscriptions (account_id, plan_id, status, started_at, expires_at)
         VALUES (?, ?, 'active', NOW(), DATE_ADD(NOW(), INTERVAL ? DAY))`,
        [accountId, plan.id, Number(plan.duration_days || 30)],
      );
      subscriptionId = Number(inserted.insertId);
    }

    const [rows] = await connection.execute('SELECT * FROM user_subscriptions WHERE id = ? LIMIT 1', [subscriptionId]);
    return rows[0] ?? null;
  });
}

export async function adminStats() {
  const [tierRows, subRow] = await Promise.all([
    query(
      `SELECT COALESCE(a.last_tier, 'bronze') AS tier, COUNT(*) AS accounts
         FROM accounts a
        WHERE a.is_active = 1
        GROUP BY COALESCE(a.last_tier, 'bronze')`,
    ),
    queryOne(
      `SELECT COUNT(*) AS n FROM user_subscriptions WHERE status = 'active' AND expires_at > NOW()`,
    ),
  ]);
  return {
    tiers: tierRows.map((row) => ({ tier: row.tier, accounts: Number(row.accounts || 0) })),
    activeSubscriptions: Number(subRow?.n || 0),
  };
}
