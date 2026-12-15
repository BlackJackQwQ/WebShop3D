import { execute, query, queryOne, withTransaction } from '../db.js';
import { fail } from '../http.js';

const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

async function ensureWalletRow(executor, accountId) {
  await executor.execute(
    'INSERT IGNORE INTO wallets (account_id, balance) VALUES (?, 0)',
    [accountId],
  );
  const [rows] = await executor.execute(
    'SELECT * FROM wallets WHERE account_id = ? LIMIT 1 FOR UPDATE',
    [accountId],
  );
  return rows[0] ?? null;
}

/**
 * Apply a signed delta inside an existing transaction connection.
 * Throws (422) when a debit would overdraw the wallet.
 * Returns { wallet, transactionId, balance }.
 */
export async function applyDelta(connection, accountId, delta, { type, orderId = null, note = null, createdBy = null } = {}) {
  const amount = round2(delta);
  if (!Number.isFinite(amount) || amount === 0) {
    fail('Wallet amount must not be zero.', 422, { amount: 'Enter a non-zero amount.' });
  }
  const wallet = await ensureWalletRow(connection, accountId);
  const balance = round2(Number(wallet.balance || 0) + amount);
  if (balance < 0) {
    fail('Insufficient wallet balance.', 422, { wallet: 'Insufficient wallet balance.' });
  }
  await connection.execute('UPDATE wallets SET balance = ? WHERE id = ?', [balance, wallet.id]);
  const [result] = await connection.execute(
    `INSERT INTO wallet_transactions
       (wallet_id, account_id, order_id, type, amount, balance_after, status, note, created_by)
     VALUES (?, ?, ?, ?, ?, ?, 'completed', ?, ?)`,
    [wallet.id, accountId, orderId, type, amount, balance, note, createdBy],
  );
  return { walletId: Number(wallet.id), transactionId: Number(result.insertId), balance };
}

/** Standalone credit/debit in its own transaction (admin actions, refunds). */
export function creditWallet(accountId, amount, options = {}) {
  return withTransaction(async (connection) => {
    const result = await applyDelta(connection, accountId, amount, options);
    return result.balance;
  });
}

export async function getWallet(accountId) {
  await execute('INSERT IGNORE INTO wallets (account_id, balance) VALUES (?, 0)', [accountId]);
  const row = await queryOne('SELECT * FROM wallets WHERE account_id = ? LIMIT 1', [accountId]);
  return row ? { id: Number(row.id), account_id: Number(row.account_id), balance: Number(row.balance || 0) } : null;
}

export async function createTopupRequest(accountId, amount, note = null) {
  const rounded = round2(amount);
  if (!Number.isFinite(rounded) || rounded <= 0) {
    fail('Top-up amount must be above zero.', 422, { amount: 'Enter an amount above zero.' });
  }
  return withTransaction(async (connection) => {
    const wallet = await ensureWalletRow(connection, accountId);
    const [result] = await connection.execute(
      `INSERT INTO wallet_transactions
         (wallet_id, account_id, type, amount, balance_after, status, note, expires_at)
       VALUES (?, ?, 'topup', ?, ?, 'pending', ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))`,
      [wallet.id, accountId, rounded, round2(wallet.balance || 0), note],
    );
    return Number(result.insertId);
  });
}

export function attachTopupPayment(transactionId, amountVnd, referenceCode) {
  return execute(
    'UPDATE wallet_transactions SET amount_vnd = ?, reference_code = ? WHERE id = ?',
    [amountVnd, referenceCode, transactionId],
  );
}

export function listTransactions(accountId, limit = 30, offset = 0) {
  return query(
    `SELECT * FROM wallet_transactions
      WHERE account_id = ?
      ORDER BY id DESC LIMIT ? OFFSET ?`,
    [accountId, limit, offset],
  );
}

export function listWallets() {
  return query(
    `SELECT w.id, w.account_id, w.balance, w.updated_at,
            a.username, a.email, a.first_name, a.last_name
       FROM wallets w
       LEFT JOIN accounts a ON a.id = w.account_id
      ORDER BY w.id DESC`,
  );
}

export function listPendingTopups() {
  return query(
    `SELECT wt.*, a.username, a.email, a.first_name, a.last_name
       FROM wallet_transactions wt
       LEFT JOIN accounts a ON a.id = wt.account_id
      WHERE wt.type = 'topup' AND wt.status = 'pending'
      ORDER BY wt.id ASC`,
  );
}

export function approveTopupRequest(transactionId, adminId) {
  return withTransaction(async (connection) => {
    const [rows] = await connection.execute(
      'SELECT * FROM wallet_transactions WHERE id = ? LIMIT 1 FOR UPDATE',
      [transactionId],
    );
    const request = rows[0] ?? null;
    if (!request) fail('Top-up request not found.', 404);
    if (request.status !== 'pending') fail('This top-up request was already handled.', 422);
    const wallet = await ensureWalletRow(connection, request.account_id);
    const balance = round2(Number(wallet.balance || 0) + Number(request.amount || 0));
    await connection.execute('UPDATE wallets SET balance = ? WHERE id = ?', [balance, wallet.id]);
    await connection.execute(
      `UPDATE wallet_transactions
          SET status = 'completed', balance_after = ?, created_by = ?
        WHERE id = ?`,
      [balance, adminId ?? null, transactionId],
    );
    return { balance, accountId: Number(request.account_id), transactionId };
  });
}

export function isTopupExpired(row) {
  if (!row || row.status !== 'pending' || !row.expires_at) return false;
  return new Date(String(row.expires_at).replace(' ', 'T')).getTime() < Date.now();
}

export function getTopupByIdForAccount(id, accountId) {
  return queryOne(
    `SELECT * FROM wallet_transactions
      WHERE id = ? AND account_id = ? AND type = 'topup' LIMIT 1`,
    [id, accountId],
  );
}

/**
 * Confirm a pending top-up by its VietQR reference code (webhook path).
 * Idempotent: an already-completed reference returns already=true.
 */
export function confirmTopupByReference(referenceCode, amountVnd) {
  return withTransaction(async (connection) => {
    const [rows] = await connection.execute(
      'SELECT * FROM wallet_transactions WHERE reference_code = ? LIMIT 1 FOR UPDATE',
      [String(referenceCode || '').trim()],
    );
    const request = rows[0] ?? null;
    if (!request) fail('Reference code not found.', 404);
    if (request.status === 'completed') {
      return { already: true, accountId: Number(request.account_id), transactionId: Number(request.id), balance: Number(request.balance_after || 0) };
    }
    if (request.status === 'expired') fail('This QR code has expired.', 410);
    if (request.status !== 'pending') fail('This top-up was already handled.', 422);
    if (isTopupExpired(request)) fail('This QR code has expired.', 410);
    if (amountVnd !== undefined && amountVnd !== null && Number(amountVnd) !== Number(request.amount_vnd)) {
      fail('Transfer amount does not match this QR code.', 422);
    }
    const wallet = await ensureWalletRow(connection, request.account_id);
    const balance = round2(Number(wallet.balance || 0) + Number(request.amount || 0));
    await connection.execute('UPDATE wallets SET balance = ? WHERE id = ?', [balance, wallet.id]);
    await connection.execute(
      `UPDATE wallet_transactions
          SET status = 'completed', balance_after = ?, note = CONCAT(COALESCE(note, ''), ' [webhook confirmed]')
        WHERE id = ?`,
      [balance, request.id],
    );
    return { already: false, accountId: Number(request.account_id), transactionId: Number(request.id), balance };
  });
}

export function rejectTopupRequest(transactionId, adminId) {
  return execute(
    `UPDATE wallet_transactions SET status = 'rejected', created_by = ?
      WHERE id = ? AND type = 'topup' AND status = 'pending'`,
    [adminId ?? null, transactionId],
  );
}
