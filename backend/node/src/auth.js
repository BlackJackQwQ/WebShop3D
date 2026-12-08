import bcrypt from 'bcryptjs';
import { queryOne } from './db.js';
import { fail } from './http.js';

const USERNAME_PATTERN = /^[A-Za-z0-9._-]{3,50}$/;

export { USERNAME_PATTERN };

/** PHP password_verify() also accepts $2y$ / $2b$ hashes from PHP's bcrypt. */
export async function verifyPassword(plain, hash) {
  if (!hash) return false;
  const normalised = String(hash).replace(/^\$2[yb]\$/, '$2a$');
  try {
    return await bcrypt.compare(String(plain ?? ''), normalised);
  } catch {
    return false;
  }
}

/** PHP password_hash(PASSWORD_DEFAULT) uses bcrypt cost 10. */
export async function hashPassword(plain) {
  return bcrypt.hash(String(plain), 10);
}

export function mapAccount(row) {
  return {
    id: Number(row.id),
    username: row.username,
    email: row.email,
    first_name: row.first_name ?? null,
    last_name: row.last_name ?? null,
    profile_picture: row.profile_picture ?? null,
    role: row.role,
    is_active: Boolean(Number(row.is_active)),
    has_password: Boolean(row.password_hash),
    created_at: row.created_at ?? null,
    last_login: row.last_login ?? null,
  };
}

export async function fetchAccount(id) {
  const row = await queryOne(
    `SELECT id, username, email, password_hash, first_name, last_name, profile_picture,
            role, is_active, created_at, last_login
     FROM accounts WHERE id = ? LIMIT 1`,
    [id]
  );
  if (!row) fail('Account not found.', 404);
  return mapAccount(row);
}

async function currentAccount(req, requiredRole = null, errorMessage = null) {
  if (req.accountId === null || req.accountId === undefined) {
    fail('Not authenticated.', 401);
  }
  const row = await queryOne(
    'SELECT role, is_active FROM accounts WHERE id = ? LIMIT 1',
    [req.accountId]
  );
  if (!row || !Number(row.is_active)) {
    fail('Account is inactive or missing.', 403);
  }
  if (requiredRole && String(row.role) !== requiredRole) {
    fail(errorMessage || 'Insufficient permissions.', 403);
  }
  return row;
}

export async function requireAdmin(req) {
  const row = await currentAccount(req, null);
  if (!['admin', 'owner'].includes(String(row.role))) {
    fail('Administrator access required.', 403);
  }
  return row;
}

export async function requireOwner(req) {
  return currentAccount(req, 'owner', 'Owner access required.');
}
