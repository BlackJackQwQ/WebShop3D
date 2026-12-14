import { execute, query, queryOne, withTransaction } from '../db.js';
import { fail } from '../http.js';
import { computeMembership, tierRank } from './membership.js';

async function ensureCreditsRow(executor, accountId) {
  await executor.execute(
    'INSERT IGNORE INTO credits (account_id, balance) VALUES (?, 0)',
    [accountId],
  );
  const [rows] = await executor.execute(
    'SELECT * FROM credits WHERE account_id = ? LIMIT 1 FOR UPDATE',
    [accountId],
  );
  return rows[0] ?? null;
}

/**
 * Apply a signed credit delta inside a transaction. Debits that would go
 * below zero fail with 422 (callers that must clamp, e.g. earn clawback on
 * cancellation, clamp before calling).
 */
export async function applyCreditDelta(connection, accountId, delta, { type, orderId = null, redemptionId = null, note = null } = {}) {
  const amount = Math.trunc(Number(delta));
  if (!Number.isFinite(amount) || amount === 0) return null;
  const row = await ensureCreditsRow(connection, accountId);
  const balance = Number(row.balance || 0) + amount;
  if (balance < 0) {
    fail('Not enough credits.', 422, { credits: 'Not enough credits.' });
  }
  await connection.execute('UPDATE credits SET balance = ? WHERE id = ?', [balance, row.id]);
  const [result] = await connection.execute(
    `INSERT INTO credit_transactions (account_id, order_id, redemption_id, type, amount, balance_after, note)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [accountId, orderId, redemptionId, type, amount, balance, note],
  );
  return { transactionId: Number(result.insertId), balance };
}

/** Standalone credit/debit in its own transaction (admin adjustments). */
export function adjustCredits(accountId, amount, note = null) {
  return withTransaction(async (connection) => {
    const result = await applyCreditDelta(connection, accountId, amount, {
      type: Number(amount) >= 0 ? 'admin_credit' : 'admin_debit',
      note,
    });
    return result?.balance ?? 0;
  });
}

/**
 * Revoke credits previously earned by an order (cancellation clawback).
 * Clamps at the current balance so the account never goes negative; the
 * ledger records only what was actually revoked.
 */
export function revokeEarnedCredits(accountId, earned, orderId) {
  const wanted = Math.trunc(Number(earned || 0));
  if (!(wanted > 0)) return Promise.resolve(0);
  return withTransaction(async (connection) => {
    const row = await ensureCreditsRow(connection, accountId);
    const revoked = Math.min(wanted, Math.max(0, Number(row.balance || 0)));
    if (revoked <= 0) return 0;
    const result = await applyCreditDelta(connection, accountId, -revoked, {
      type: 'earn_reversal',
      orderId,
      note: 'Credits revoked for cancelled order',
    });
    return result?.balance ?? 0;
  });
}

export async function getCredits(accountId) {
  await execute('INSERT IGNORE INTO credits (account_id, balance) VALUES (?, 0)', [accountId]);
  const row = await queryOne('SELECT * FROM credits WHERE account_id = ? LIMIT 1', [accountId]);
  return row ? { id: Number(row.id), account_id: Number(row.account_id), balance: Number(row.balance || 0) } : null;
}

export function listTransactions(accountId, limit = 30, offset = 0) {
  return query(
    `SELECT * FROM credit_transactions WHERE account_id = ? ORDER BY id DESC LIMIT ? OFFSET ?`,
    [accountId, limit, offset],
  );
}

const REWARD_SELECT = `
  SELECT r.*,
         v.code AS voucher_code, v.title AS voucher_title, v.type AS voucher_type,
         v.kind AS voucher_kind, v.value AS voucher_value, v.min_spend AS voucher_min_spend,
         p.name AS product_name, p.price AS product_price, p.image AS product_image
    FROM credit_rewards r
    LEFT JOIN vouchers v ON v.id = r.voucher_id
    LEFT JOIN products p ON p.id = r.product_id
`;

export function listRewards() {
  return query(`${REWARD_SELECT} WHERE r.is_active = 1 ORDER BY r.credit_cost ASC, r.id ASC`);
}

export function listAllRewards() {
  return query(`${REWARD_SELECT} ORDER BY r.id DESC`);
}

export function findReward(id) {
  return queryOne(`${REWARD_SELECT} WHERE r.id = ? LIMIT 1`, [id]);
}

export function createReward(payload) {
  return execute(
    `INSERT INTO credit_rewards (title, kind, credit_cost, voucher_id, product_id, min_tier, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [payload.title, payload.kind, payload.creditCost, payload.voucherId, payload.productId, payload.minTier || 'bronze', payload.isActive ? 1 : 0],
  );
}

export function updateReward(id, payload) {
  return execute(
    `UPDATE credit_rewards
        SET title = ?, kind = ?, credit_cost = ?, voucher_id = ?, product_id = ?, min_tier = ?, is_active = ?
      WHERE id = ?`,
    [payload.title, payload.kind, payload.creditCost, payload.voucherId, payload.productId, payload.minTier || 'bronze', payload.isActive ? 1 : 0, id],
  );
}

export function removeReward(id) {
  return execute('DELETE FROM credit_rewards WHERE id = ?', [id]);
}

export function countRedemptions(rewardId) {
  return queryOne('SELECT COUNT(*) AS n FROM credit_redemptions WHERE reward_id = ?', [rewardId]);
}

export function listRedemptions(accountId) {
  return query(
    `SELECT cr.*, r.title AS reward_title, r.kind AS reward_kind, r.product_id, r.voucher_id,
            p.name AS product_name, p.price AS product_price, p.image AS product_image,
            v.code AS voucher_code
       FROM credit_redemptions cr
       JOIN credit_rewards r ON r.id = cr.reward_id
       LEFT JOIN products p ON p.id = r.product_id
       LEFT JOIN vouchers v ON v.id = r.voucher_id
      WHERE cr.account_id = ?
      ORDER BY cr.id DESC`,
    [accountId],
  );
}

export function listCredits() {
  return query(
    `SELECT c.id, c.account_id, c.balance, c.updated_at,
            a.username, a.email, a.first_name, a.last_name
       FROM credits c
       LEFT JOIN accounts a ON a.id = c.account_id
      ORDER BY c.id DESC`,
  );
}

/**
 * Redeem a reward: debit credits and either claim the linked voucher for the
 * shopper (voucher kind) or record an unused freebie to apply at checkout.
 */
export function redeemReward(accountId, rewardId) {
  return withTransaction(async (connection) => {
    const [rewardRows] = await connection.execute(
      'SELECT * FROM credit_rewards WHERE id = ? LIMIT 1 FOR UPDATE',
      [rewardId],
    );
    const reward = rewardRows[0] ?? null;
    if (!reward) fail('Reward not found.', 404);
    if (Number(reward.is_active) !== 1) fail('This reward is not available.', 422, { reward: 'Reward inactive.' });

    const membership = await computeMembership(accountId, connection);
    const requiredRank = tierRank(reward.min_tier || 'bronze');
    if (!membership.subscription && membership.tierRank < requiredRank) {
      fail(`This reward requires ${reward.min_tier} tier or an active VIP subscription.`, 422, { tier: 'tier_locked' });
    }

    const cost = Math.trunc(Number(reward.credit_cost || 0));
    if (!(cost > 0)) fail('This reward has no credit cost.', 422);

    const creditsRow = await ensureCreditsRow(connection, accountId);
    if (Number(creditsRow.balance || 0) < cost) {
      fail('Not enough credits for this reward.', 422, { credits: 'Not enough credits.' });
    }

    let voucherClaimId = null;
    if (reward.kind === 'voucher') {
      if (!reward.voucher_id) fail('Reward voucher is misconfigured.', 422);
      const [voucherRows] = await connection.execute(
        'SELECT * FROM vouchers WHERE id = ? LIMIT 1 FOR UPDATE',
        [reward.voucher_id],
      );
      const voucher = voucherRows[0] ?? null;
      if (!voucher || Number(voucher.is_active) !== 1) fail('Reward voucher is not available.', 422);
      const [inserted] = await connection.execute(
        `INSERT INTO voucher_claims (voucher_id, account_id, status) VALUES (?, ?, 'claimed')`,
        [voucher.id, accountId],
      );
      voucherClaimId = Number(inserted.insertId);
    }

    const [redemption] = await connection.execute(
      `INSERT INTO credit_redemptions
         (account_id, reward_id, kind, status, credits_spent, voucher_claim_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [accountId, reward.id, reward.kind, reward.kind === 'voucher' ? 'used' : 'unused', cost, voucherClaimId],
    );
    const redemptionId = Number(redemption.insertId);

    const result = await applyCreditDelta(connection, accountId, -cost, {
      type: reward.kind === 'voucher' ? 'redeem_voucher' : 'redeem_freebie',
      redemptionId,
      note: reward.title,
    });

    return {
      redemptionId,
      kind: reward.kind,
      voucherClaimId,
      balance: result?.balance ?? 0,
    };
  });
}

/** Lock an unused freebie redemption for checkout use. */
export async function findFreebieForUpdate(connection, id, accountId) {
  const [rows] = await connection.execute(
    `SELECT cr.*, r.product_id
       FROM credit_redemptions cr
       JOIN credit_rewards r ON r.id = cr.reward_id
      WHERE cr.id = ? AND cr.account_id = ? AND cr.kind = 'freebie' AND cr.status = 'unused'
      LIMIT 1 FOR UPDATE`,
    [id, accountId],
  );
  return rows[0] ?? null;
}

export function markFreebieUsed(connection, redemptionId, orderId) {
  return connection.execute(
    `UPDATE credit_redemptions SET status = 'used', order_id = ?, used_at = NOW() WHERE id = ?`,
    [orderId, redemptionId],
  );
}

export function releaseFreebieForOrder(orderId) {
  return execute(
    `UPDATE credit_redemptions SET status = 'unused', order_id = NULL, used_at = NULL
      WHERE order_id = ? AND kind = 'freebie' AND status = 'used'`,
    [orderId],
  );
}
