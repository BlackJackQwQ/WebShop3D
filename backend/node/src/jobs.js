import { execute, query, queryOne } from './db.js';
import * as membershipRepo from './models/membership.js';

/**
 * Background jobs (server-side scripting): interval-driven maintenance that
 * runs inside the Node.js process. Each job is guarded against overlapping
 * runs and failures are logged without stopping the API.
 */
export const JOB_INTERVALS_MS = {
  'topups-expire': 60 * 1000,
  'tier-sync': 6 * 60 * 60 * 1000,
  cleanup: 24 * 60 * 60 * 1000,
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

const JOB_FNS = {
  'topups-expire': expireTopups,
  'tier-sync': syncAllTiers,
  cleanup: cleanupExpiredData,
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

  console.log('[jobs] background jobs scheduled:', Object.keys(JOB_FNS).join(', '));
  return () => timers.forEach((t) => { clearInterval(t); clearTimeout(t); });
}
