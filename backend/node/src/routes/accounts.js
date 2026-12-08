import express from 'express';
import { query, queryOne, execute } from '../db.js';
import { route, sendJson, fail, body, field, toInt } from '../http.js';
import { requireOwner, fetchAccount, mapAccount } from '../auth.js';

const ACCOUNT_ROLES = ['user', 'admin', 'owner'];

export function accountsRouter() {
  const router = express.Router();

  router.get('/accounts', route(async (req, res) => {
    await requireOwner(req);
    const search = field(req.query, 'q');
    const params = [];
    let where = '';
    if (search !== '') {
      where = ' WHERE (username LIKE ? OR email LIKE ? OR first_name LIKE ? OR last_name LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }

    const rows = await query(
      `SELECT id, username, email, first_name, last_name, profile_picture, role, is_active, created_at, last_login
       FROM accounts${where} ORDER BY id ASC LIMIT 200`,
      params
    );

    // The PHP list endpoint omitted password_hash, so has_password was always
    // false here. Preserve that exact quirk for contract compatibility.
    sendJson(res, {
      items: rows.map((row) => ({ ...mapAccount(row), has_password: false })),
    });
  }));

  router.post('/accounts/update', route(async (req, res) => {
    await requireOwner(req);
    const data = await body(req);
    const id = toInt(data.id ?? 0);
    if (id <= 0) fail('Invalid account id.', 400);

    const role = 'role' in data ? String(data.role ?? '').trim().toLowerCase() : null;
    const hasActive = Object.prototype.hasOwnProperty.call(data, 'is_active');
    // PHP (bool) cast: any non-empty JSON value is truthy.
    const isActive = hasActive ? Boolean(data.is_active) : null;

    if (role === null && !hasActive) fail('Nothing to update.', 422);
    if (role !== null && !ACCOUNT_ROLES.includes(role)) {
      fail('Invalid role.', 422, { role: 'Choose user, admin or owner.' });
    }

    const target = await fetchAccount(id);
    const isSelf = req.accountId !== null && req.accountId === id;
    const willLoseOwner = target.role === 'owner' && ((role !== null && role !== 'owner') || isActive === false);

    if (isSelf && willLoseOwner) fail('You cannot remove your own owner access.', 403);
    if (willLoseOwner) {
      const owners = await queryOne("SELECT COUNT(*) AS n FROM accounts WHERE role = 'owner' AND is_active = 1");
      if (Number(owners?.n ?? 0) <= 1) fail('At least one active owner is required.', 409);
    }

    const sets = [];
    const params = [];
    if (role !== null) {
      sets.push('role = ?');
      params.push(role);
    }
    if (hasActive) {
      sets.push('is_active = ?');
      params.push(isActive ? 1 : 0);
    }
    params.push(id);
    await execute(`UPDATE accounts SET ${sets.join(', ')} WHERE id = ?`, params);

    sendJson(res, { updated: true, account: await fetchAccount(id) });
  }));

  return router;
}
