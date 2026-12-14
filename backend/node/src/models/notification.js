import { execute, query, queryOne } from '../db.js';
import { publish } from '../events.js';

export async function createNotification(accountId, { type, titleKey, vars = null, link = null }) {
  try {
    const result = await execute(
      `INSERT INTO notifications (account_id, type, title_key, title_vars, link, is_read)
       VALUES (?, ?, ?, ?, ?, 0)`,
      [accountId, type, titleKey, vars ? JSON.stringify(vars) : null, link],
    );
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
