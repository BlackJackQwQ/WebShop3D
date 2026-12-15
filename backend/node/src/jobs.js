import { execute, query, queryOne } from './db.js';
import * as membershipRepo from './models/membership.js';
import * as wishlistRepo from './models/wishlist.js';
import * as discountRepo from './models/discount.js';
import { createNotification } from './models/notification.js';
import { getPreferences } from './models/profile.js';
import { formatVnd } from './money.js';
import { sendMail } from './mailer.js';

/**
 * Background jobs (server-side scripting): interval-driven maintenance that
 * runs inside the Node.js process. Each job is guarded against overlapping
 * runs and failures are logged without stopping the API.
 */
export const JOB_INTERVALS_MS = {
  'topups-expire': 60 * 1000,
  'tier-sync': 6 * 60 * 60 * 1000,
  cleanup: 24 * 60 * 60 * 1000,
  'price-watch': 15 * 60 * 1000,
  'deal-expiring': 60 * 60 * 1000,
  'voucher-expiry': 60 * 60 * 1000,
  'tier-warning': 24 * 60 * 60 * 1000,
  'vip-expiry': 24 * 60 * 60 * 1000,
};

const lastRun = {};
const running = new Set();

async function record(name, fn) {
  if (running.has(name)) return { skipped: true };
  running.add(name);
  try {
    const result = await fn();
    lastRun[name] = { at: new Date().toISOString(), result };
    console.log(`[jobs] ${name} done:`, JSON.stringify(result));
    return result;
  } catch (error) {
    console.error(`[jobs] ${name} failed:`, error?.message || error);
    lastRun[name] = { at: new Date().toISOString(), error: String(error?.message || error) };
    return { error: String(error?.message || error) };
  } finally {
    running.delete(name);
  }
}

export async function expireTopups() {
  const result = await execute(
    `UPDATE wallet_transactions
        SET status = 'expired'
      WHERE type = 'topup' AND status = 'pending'
        AND expires_at IS NOT NULL AND expires_at < NOW()`,
  );
  return { expired: result.affectedRows || 0 };
}

export async function syncAllTiers() {
  const accounts = await query('SELECT id, last_tier FROM accounts WHERE is_active = 1');
  let upgraded = 0;
  let downgraded = 0;
  for (const account of accounts) {
    const before = account.last_tier || null;
    const membership = await membershipRepo.syncTier(Number(account.id));
    if (before && membership.tier !== before) {
      if (membershipRepo.tierRank(membership.tier) > membershipRepo.tierRank(before)) upgraded += 1;
      else downgraded += 1;
    }
  }
  return { accounts: accounts.length, upgraded, downgraded };
}

export async function cleanupExpiredData() {
  const clearedEmails = await execute(
    `UPDATE accounts
        SET email_verification_code = NULL, email_verification_expires = NULL
      WHERE email_verification_expires IS NOT NULL AND email_verification_expires < NOW()`,
  );
  const clearedPhones = await execute(
    `UPDATE accounts
        SET phone_verification_code = NULL, phone_verification_expires = NULL
      WHERE phone_verification_expires IS NOT NULL AND phone_verification_expires < NOW()`,
  );
  const deletedNotifications = await execute(
    `DELETE FROM notifications WHERE is_read = 1 AND created_at < DATE_SUB(NOW(), INTERVAL 90 DAY)`,
  );
  return {
    cleared_email_codes: clearedEmails.affectedRows || 0,
    cleared_phone_codes: clearedPhones.affectedRows || 0,
    deleted_notifications: deletedNotifications.affectedRows || 0,
  };
}

/** Watch wishlist prices: notify when the effective price drops >= 5%. */
export async function priceWatch() {
  const rules = await discountRepo.listActive();
  const rows = await wishlistRepo.rowsForPriceWatch();
  let notified = 0;
  for (const row of rows) {
    const snapshot = Number(row.price_at_add || 0);
    if (!(snapshot > 0)) continue;
    const effective = wishlistRepo.effectivePrice(
      { id: row.product_id, price: row.price, category: row.category },
      rules,
    );
    if (effective >= snapshot) continue;
    const accountId = Number(row.account_id);
    const prefs = await getPreferences(accountId);
    if (prefs.stock_alerts !== false && effective <= snapshot * 0.95) {
      const created = await createNotification(accountId, {
        type: 'wishlist.price_drop',
        titleKey: 'notifications.wishlistPriceDrop',
        vars: { title: row.name || '', price: formatVnd(effective), oldPrice: formatVnd(snapshot) },
        link: `/product/${row.product_id}`,
        dedupeKey: `pd:${row.product_id}:${effective}`,
      });
      if (created) {
        notified += 1;
        if (effective <= snapshot * 0.9 && prefs.email_notifications !== false) {
          const account = await queryOne('SELECT email, email_verified_at FROM accounts WHERE id = ? LIMIT 1', [accountId]);
          if (account?.email && account.email_verified_at) {
            await sendMail({
              to: account.email,
              subject: `Price drop: ${row.name || ''}`,
              text: `${row.name || 'An item you like'} dropped from ${formatVnd(snapshot)} to ${formatVnd(effective)}.`,
            }).catch(() => {});
          }
        }
      }
    }
    await wishlistRepo.updateSnapshot(accountId, row.product_id, effective);
  }
  return { checked: rows.length, notified };
}

/** Warn wishlist owners when a matching discount rule ends within 24h. */
export async function dealExpiring() {
  const rules = await discountRepo.listActive();
  const soon = rules.filter((rule) => {
    if (!rule.ends_at) return false;
    const ends = new Date(String(rule.ends_at).replace(' ', 'T')).getTime();
    return ends > Date.now() && ends <= Date.now() + 24 * 60 * 60 * 1000;
  });
  let notified = 0;
  const today = new Date().toISOString().slice(0, 10);
  for (const rule of soon) {
    const rows = await wishlistRepo.rowsMatchingRule(rule);
    const byAccount = new Map();
    for (const row of rows) {
      if (!byAccount.has(row.account_id)) byAccount.set(row.account_id, row);
    }
    for (const [accountId, row] of byAccount) {
      const prefs = await getPreferences(Number(accountId));
      if (prefs.promotion_alerts === false) continue;
      const created = await createNotification(Number(accountId), {
        type: 'deal.expiring',
        titleKey: 'notifications.dealExpiring',
        vars: { title: row.name || rule.name || '', endsAt: String(rule.ends_at).slice(0, 10) },
        link: `/product/${row.product_id}`,
        dedupeKey: `dealexp:${rule.id}:${today}`,
      });
      if (created) notified += 1;
    }
  }
  return { rules: soon.length, notified };
}

/** Remind shoppers about claimed vouchers expiring within 48 hours. */
export async function voucherExpiring() {
  const rows = await query(
    `SELECT c.id AS claim_id, c.account_id, v.code, v.ends_at
       FROM voucher_claims c
       JOIN vouchers v ON v.id = c.voucher_id
      WHERE c.status = 'claimed' AND v.is_active = 1
        AND v.ends_at IS NOT NULL AND v.ends_at > NOW()
        AND v.ends_at <= DATE_ADD(NOW(), INTERVAL 48 HOUR)`,
  );
  let notified = 0;
  for (const row of rows) {
    const created = await createNotification(Number(row.account_id), {
      type: 'voucher.expiring',
      titleKey: 'notifications.voucherExpiring',
      vars: { code: row.code || '', expires: String(row.ends_at).slice(0, 10) },
      link: '/vouchers',
      dedupeKey: `vexp:${row.claim_id}`,
    });
    if (created) notified += 1;
  }
  return { checked: rows.length, notified };
}

/** Warn members whose spend is about to age out of the 30-day tier window. */
export async function tierWarning() {
  const accounts = await query(
    `SELECT id, last_tier FROM accounts
      WHERE is_active = 1 AND last_tier IS NOT NULL AND last_tier <> 'bronze'`,
  );
  let notified = 0;
  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const weekKey = monday.toISOString().slice(0, 10);
  for (const account of accounts) {
    const accountId = Number(account.id);
    const membership = await membershipRepo.computeMembership(accountId);
    const aging = await queryOne(
      `SELECT COALESCE(SUM(total_amount), 0) AS aging FROM orders
        WHERE account_id = ? AND status <> 'cancelled'
          AND created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
          AND created_at < DATE_SUB(NOW(), INTERVAL 23 DAY)`,
      [accountId],
    );
    const projected = Math.max(0, membership.spentVnd - Math.round(Number(aging?.aging || 0)));
    const future = membershipRepo.tierForSpend(projected, membership.settings);
    if (membershipRepo.tierRank(future.id) < membership.tierRank) {
      const created = await createNotification(accountId, {
        type: 'membership.downgrade_warning',
        titleKey: 'notifications.tierDowngradeWarning',
        vars: { fromTier: membership.tier, toTier: future.id },
        link: '/vip',
        dedupeKey: `tierwarn:${accountId}:${future.id}:${weekKey}`,
      });
      if (created) notified += 1;
    }
  }
  return { checked: accounts.length, notified };
}

/** Remind VIP subscribers whose plan expires within 3 days. */
export async function vipExpiring() {
  const rows = await query(
    `SELECT s.id AS sub_id, s.account_id, s.expires_at, p.title AS plan_title
       FROM user_subscriptions s
       JOIN vip_plans p ON p.id = s.plan_id
      WHERE s.status = 'active' AND s.expires_at > NOW()
        AND s.expires_at <= DATE_ADD(NOW(), INTERVAL 3 DAY)`,
  );
  let notified = 0;
  for (const row of rows) {
    const created = await createNotification(Number(row.account_id), {
      type: 'vip.expiring',
      titleKey: 'notifications.vipExpiring',
      vars: { title: row.plan_title || '', expires: String(row.expires_at).slice(0, 10) },
      link: '/vip',
      dedupeKey: `vipexp:${row.sub_id}`,
    });
    if (created) notified += 1;
  }
  return { checked: rows.length, notified };
}

const JOB_FNS = {
  'topups-expire': expireTopups,
  'tier-sync': syncAllTiers,
  cleanup: cleanupExpiredData,
  'price-watch': priceWatch,
  'deal-expiring': dealExpiring,
  'voucher-expiry': voucherExpiring,
  'tier-warning': tierWarning,
  'vip-expiry': vipExpiring,
};

export function getJobStatus() {
  return {
    jobs: { ...lastRun },
    intervals_ms: { ...JOB_INTERVALS_MS },
  };
}

export async function runJobsNow(names) {
  const selected = (names || []).filter((name) => JOB_FNS[name]);
  const results = {};
  for (const name of selected) {
    results[name] = await record(name, JOB_FNS[name]);
  }
  return results;
}

export function startBackgroundJobs() {
  const timers = [];
  const schedule = (name, interval, initialDelay = 0) => {
    const run = () => { record(name, JOB_FNS[name]); };
    if (initialDelay > 0) {
      const t = setTimeout(run, initialDelay);
      t.unref?.();
      timers.push(t);
    }
    const timer = setInterval(run, interval);
    timer.unref?.();
    timers.push(timer);
  };

  schedule('topups-expire', JOB_INTERVALS_MS['topups-expire']);
  schedule('tier-sync', JOB_INTERVALS_MS['tier-sync'], 60 * 1000);
  schedule('cleanup', JOB_INTERVALS_MS.cleanup, 5 * 60 * 1000);
  schedule('price-watch', JOB_INTERVALS_MS['price-watch'], 30 * 1000);
  schedule('deal-expiring', JOB_INTERVALS_MS['deal-expiring']);
  schedule('voucher-expiry', JOB_INTERVALS_MS['voucher-expiry']);
  schedule('tier-warning', JOB_INTERVALS_MS['tier-warning'], 2 * 60 * 1000);
  schedule('vip-expiry', JOB_INTERVALS_MS['vip-expiry'], 2 * 60 * 1000);

  console.log('[jobs] background jobs scheduled:', Object.keys(JOB_FNS).join(', '));
  return () => timers.forEach((t) => { clearInterval(t); clearTimeout(t); });
}
