import { execute, query, queryOne } from '../db.js';

export function listAll() {
  return query('SELECT * FROM vouchers ORDER BY id DESC');
}

export function listClaimable() {
  return query(
    `SELECT v.*,
            (SELECT COUNT(*) FROM voucher_claims c WHERE c.voucher_id = v.id) AS claimed_count,
            (SELECT COUNT(*) FROM voucher_claims c WHERE c.voucher_id = v.id AND c.status = 'used') AS used_count
       FROM vouchers v
      WHERE v.is_active = 1
        AND (v.starts_at IS NULL OR v.starts_at <= NOW())
        AND (v.ends_at IS NULL OR v.ends_at >= NOW())
      ORDER BY v.id DESC`,
  );
}

export function findById(id) {
  return queryOne('SELECT * FROM vouchers WHERE id = ? LIMIT 1', [id]);
}

export function findByCode(code) {
  return queryOne('SELECT * FROM vouchers WHERE code = ? LIMIT 1', [String(code || '').trim().toUpperCase()]);
}

export function create(payload) {
  return execute(
    `INSERT INTO vouchers
       (code, title, type, kind, scope_type, scope_value, value, max_discount,
        min_spend, starts_at, ends_at, total_limit, per_user_limit, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      payload.code,
      payload.title,
      payload.type,
      payload.kind,
      payload.scopeType,
      payload.scopeValue,
      payload.value,
      payload.maxDiscount,
      payload.minSpend,
      payload.startsAt,
      payload.endsAt,
      payload.totalLimit,
      payload.perUserLimit,
      payload.isActive ? 1 : 0,
    ],
  );
}

export function update(id, payload) {
  return execute(
    `UPDATE vouchers
        SET code = ?, title = ?, type = ?, kind = ?, scope_type = ?, scope_value = ?,
            value = ?, max_discount = ?, min_spend = ?, starts_at = ?, ends_at = ?,
            total_limit = ?, per_user_limit = ?, is_active = ?
      WHERE id = ?`,
    [
      payload.code,
      payload.title,
      payload.type,
      payload.kind,
      payload.scopeType,
      payload.scopeValue,
      payload.value,
      payload.maxDiscount,
      payload.minSpend,
      payload.startsAt,
      payload.endsAt,
      payload.totalLimit,
      payload.perUserLimit,
      payload.isActive ? 1 : 0,
      id,
    ],
  );
}

export function remove(id) {
  return execute('DELETE FROM vouchers WHERE id = ?', [id]);
}

export function countClaims(voucherId) {
  return queryOne('SELECT COUNT(*) AS n FROM voucher_claims WHERE voucher_id = ?', [voucherId]);
}

export function countUserClaims(voucherId, accountId) {
  return queryOne(
    'SELECT COUNT(*) AS n FROM voucher_claims WHERE voucher_id = ? AND account_id = ?',
    [voucherId, accountId],
  );
}

export function createClaim(voucherId, accountId) {
  return execute(
    'INSERT INTO voucher_claims (voucher_id, account_id, status) VALUES (?, ?, ?)',
    [voucherId, accountId, 'claimed'],
  );
}

export function findClaim(id) {
  return queryOne('SELECT * FROM voucher_claims WHERE id = ? LIMIT 1', [id]);
}

export function findClaimForAccount(id, accountId) {
  return queryOne(
    'SELECT * FROM voucher_claims WHERE id = ? AND account_id = ? LIMIT 1',
    [id, accountId],
  );
}

/** Lock a claim row inside a checkout transaction. */
export async function findClaimForUpdate(connection, id, accountId) {
  const [rows] = await connection.execute(
    'SELECT * FROM voucher_claims WHERE id = ? AND account_id = ? LIMIT 1 FOR UPDATE',
    [id, accountId],
  );
  return rows[0] ?? null;
}

export async function findVoucherForUpdate(connection, id) {
  const [rows] = await connection.execute(
    'SELECT * FROM vouchers WHERE id = ? LIMIT 1 FOR UPDATE',
    [id],
  );
  return rows[0] ?? null;
}

export function markClaimUsed(connection, claimId, orderId, discountAmount, shippingDiscount) {
  return connection.execute(
    `UPDATE voucher_claims
        SET status = 'used', order_id = ?, discount_amount = ?, shipping_discount = ?, used_at = NOW()
      WHERE id = ?`,
    [orderId, discountAmount, shippingDiscount, claimId],
  );
}

export function listClaimsForAccount(accountId) {
  return query(
    `SELECT c.*, v.code, v.title, v.type, v.kind, v.scope_type, v.scope_value,
            v.value, v.max_discount, v.min_spend, v.starts_at, v.ends_at,
            v.total_limit, v.per_user_limit, v.is_active AS voucher_active
       FROM voucher_claims c
       JOIN vouchers v ON v.id = c.voucher_id
      WHERE c.account_id = ?
      ORDER BY c.id DESC`,
    [accountId],
  );
}

export function countClaimsForVoucher(voucherId) {
  return queryOne('SELECT COUNT(*) AS n FROM voucher_claims WHERE voucher_id = ?', [voucherId]);
}
