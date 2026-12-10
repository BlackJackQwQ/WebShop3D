import express from 'express';
import { accountRepo } from '../models/index.js';
import { route, sendJson, fail, body, field, toInt } from '../http.js';
import { requireOwner, fetchAccount, mapAccount } from '../auth.js';

const ACCOUNT_ROLES = ['user', 'admin', 'owner'];

export function accountsRouter() {
  const router = express.Router();

  router.get('/accounts', route(async (req, res) => {
    await requireOwner(req);
    const search = field(req.query, 'q');
    const rows = await accountRepo.list(search);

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
      const owners = await accountRepo.countActiveOwners();
      if (Number(owners?.n ?? 0) <= 1) fail('At least one active owner is required.', 409);
    }

    await accountRepo.setRoleStatus(id, {
      role,
      isActive: hasActive ? isActive : null,
    });

    sendJson(res, { updated: true, account: await fetchAccount(id) });
  }));

  return router;
}
