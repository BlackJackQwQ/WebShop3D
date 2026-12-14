import { execute, query, queryOne } from '../db.js';

export function mapAddress(row) {
  return {
    id: Number(row.id),
    account_id: Number(row.account_id),
    label: row.label || 'Home',
    full_name: row.full_name || '',
    line1: row.line1 || '',
    line2: row.line2 || null,
    city: row.city || '',
    region: row.region || null,
    postal_code: row.postal_code || null,
    country: row.country || '',
    is_default: Boolean(Number(row.is_default)),
    created_at: row.created_at ?? null,
  };
}

export function listAddresses(accountId) {
  return query(
    'SELECT * FROM user_addresses WHERE account_id = ? ORDER BY is_default DESC, id DESC',
    [accountId],
  );
}

export function findAddress(id, accountId) {
  return queryOne('SELECT * FROM user_addresses WHERE id = ? AND account_id = ? LIMIT 1', [id, accountId]);
}

export async function createAddress(accountId, address) {
  if (address.isDefault) {
    await execute('UPDATE user_addresses SET is_default = 0 WHERE account_id = ?', [accountId]);
  }
  const result = await execute(
    `INSERT INTO user_addresses
       (account_id, label, full_name, line1, line2, city, region, postal_code, country, is_default)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      accountId, address.label, address.fullName, address.line1, address.line2,
      address.city, address.region, address.postalCode, address.country,
      address.isDefault ? 1 : 0,
    ],
  );
  return Number(result.insertId);
}

export async function updateAddress(id, accountId, address) {
  if (address.isDefault) {
    await execute('UPDATE user_addresses SET is_default = 0 WHERE account_id = ?', [accountId]);
  }
  await execute(
    `UPDATE user_addresses
        SET label = ?, full_name = ?, line1 = ?, line2 = ?, city = ?, region = ?,
            postal_code = ?, country = ?, is_default = ?
      WHERE id = ? AND account_id = ?`,
    [
      address.label, address.fullName, address.line1, address.line2, address.city,
      address.region, address.postalCode, address.country, address.isDefault ? 1 : 0,
      id, accountId,
    ],
  );
}

export function removeAddress(id, accountId) {
  return execute('DELETE FROM user_addresses WHERE id = ? AND account_id = ?', [id, accountId]);
}

const DEFAULT_PREFERENCES = {
  email_notifications: true,
  order_receipts: true,
  promotion_alerts: true,
  stock_alerts: false,
};

export function mapPreferences(row) {
  if (!row) return { ...DEFAULT_PREFERENCES };
  return {
    email_notifications: Boolean(Number(row.email_notifications)),
    order_receipts: Boolean(Number(row.order_receipts)),
    promotion_alerts: Boolean(Number(row.promotion_alerts)),
    stock_alerts: Boolean(Number(row.stock_alerts)),
  };
}

export async function getPreferences(accountId) {
  const row = await queryOne('SELECT * FROM user_preferences WHERE account_id = ? LIMIT 1', [accountId]);
  return mapPreferences(row);
}

export async function upsertPreferences(accountId, prefs) {
  await execute(
    `INSERT INTO user_preferences
       (account_id, email_notifications, order_receipts, promotion_alerts, stock_alerts)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       email_notifications = VALUES(email_notifications),
       order_receipts = VALUES(order_receipts),
       promotion_alerts = VALUES(promotion_alerts),
       stock_alerts = VALUES(stock_alerts)`,
    [
      accountId,
      prefs.email_notifications ? 1 : 0,
      prefs.order_receipts ? 1 : 0,
      prefs.promotion_alerts ? 1 : 0,
      prefs.stock_alerts ? 1 : 0,
    ],
  );
  return getPreferences(accountId);
}
