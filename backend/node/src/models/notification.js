import { execute, query, queryOne } from '../db.js';
import { publish } from '../events.js';
import { getPreferences } from './profile.js';

export async function createNotification(accountId, { type, titleKey, vars = null, link = null, dedupeKey = null }) {
  try {
    const result = await execute(
      `INSERT IGNORE INTO notifications (account_id, type, title_key, title_vars, link, is_read, dedupe_key)
       VALUES (?, ?, ?, ?, ?, 0, ?)`,
      [accountId, type, titleKey, vars ? JSON.stringify(vars) : null, link, dedupeKey],
    );
    if (!result.affectedRows) return null; // dedupe hit — already notified
    const row = await queryOne('SELECT * FROM notifications WHERE id = ? LIMIT 1', [Number(result.insertId)]);
    const notification = row ? mapNotification(row) : null;
    if (notification) {
      publish(`user:${accountId}`, 'notification.new', { notification });
    }
    return notification;
  } catch (error) {
    console.error('[notifications] create failed:', error?.message || error);
    return null;
  }
}

/**
 * Notify everyone who wishlisted a product, honoring their notification
 * preference for the given key (e.g. 'stock_alerts'). Returns how many
 * notifications were actually created. `emailFn(account)` is called per
 * recipient only when a notification was created and email prefs allow it.
 */
export async function notifyWishlistUsers(productId, { type, titleKey, vars = null, link = null, dedupeKey = null, prefKey = 'stock_alerts', emailFn = null }) {
  try {
    const rows = await query(
      'SELECT account_id FROM user_wishlist WHERE product_id = ?',
      [productId],
    );
    let created = 0;
    for (const row of rows) {
      const accountId = Number(row.account_id);
      const prefs = await getPreferences(accountId);
      if (prefKey && prefs[prefKey] === false) continue;
      const notification = await createNotification(accountId, { type, titleKey, vars, link, dedupeKey });
      if (!notification) continue;
      created += 1;
      if (emailFn && prefs.email_notifications !== false) {
        try { await emailFn(accountId); } catch { /* email never breaks notifications */ }
      }
    }
    return created;
  } catch (error) {
    console.error('[notifications] notifyWishlistUsers failed:', error?.message || error);
    return 0;
  }
}

export async function notifyAdmins(payload) {
  try {
    const rows = await query(
      `SELECT id FROM accounts WHERE role IN ('admin', 'owner') AND is_active = 1`,
    );
    for (const row of rows) {
      await createNotification(Number(row.id), payload);
    }
  } catch (error) {
    console.error('[notifications] notifyAdmins failed:', error?.message || error);
  }
}

export function mapNotification(row) {
  let vars = null;
  if (row.title_vars) {
    try { vars = JSON.parse(row.title_vars); } catch { vars = null; }
  }
  return {
    id: Number(row.id),
    account_id: Number(row.account_id),
    type: row.type,
    title_key: row.title_key,
    vars,
    link: row.link || null,
    is_read: Boolean(Number(row.is_read)),
    created_at: row.created_at ?? null,
  };
}

export function listForAccount(accountId, limit = 50, offset = 0) {
  return query(
    `SELECT * FROM notifications WHERE account_id = ? ORDER BY id DESC LIMIT ? OFFSET ?`,
    [accountId, limit, offset],
  );
}

export async function unreadCount(accountId) {
  const row = await queryOne(
    'SELECT COUNT(*) AS n FROM notifications WHERE account_id = ? AND is_read = 0',
    [accountId],
  );
  return Number(row?.n || 0);
}

export function markRead(id, accountId) {
  return execute('UPDATE notifications SET is_read = 1 WHERE id = ? AND account_id = ?', [id, accountId]);
}

export function markAllRead(accountId) {
  return execute('UPDATE notifications SET is_read = 1 WHERE account_id = ? AND is_read = 0', [accountId]);
}
