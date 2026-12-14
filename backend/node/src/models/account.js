import { execute, query, queryOne } from '../db.js';

// Every accounts query lives here. Routes pass values as `?` parameters so a
// request can never change the shape of the statement.
const PUBLIC_COLUMNS = `id, username, email, email_verified_at, first_name, last_name, profile_picture,
       role, is_active, created_at, last_login`;

export function findForLogin(identifier) {
  return queryOne(
    'SELECT * FROM accounts WHERE username = ? OR email = ? LIMIT 1',
    [identifier, identifier]
  );
}

export function findByEmail(email) {
  return queryOne('SELECT * FROM accounts WHERE email = ? LIMIT 1', [email]);
}

/** Includes password_hash so `mapAccount` can report `has_password`. */
export function findById(id) {
  return queryOne(
    `SELECT id, username, email, email_verified_at, email_verification_code, email_verification_expires,
            password_hash, first_name, last_name, profile_picture,
            role, is_active, created_at, last_login
       FROM accounts WHERE id = ? LIMIT 1`,
    [id]
  );
}

export function setEmailVerification(id, email, code) {
  return execute(
    `UPDATE accounts
        SET email = ?, email_verification_code = ?,
            email_verification_expires = DATE_ADD(NOW(), INTERVAL 15 MINUTE)
      WHERE id = ?`,
    [email, code, id],
  );
}

export function markEmailVerified(id) {
  return execute(
    `UPDATE accounts
        SET email_verified_at = COALESCE(email_verified_at, NOW()),
            email_verification_code = NULL, email_verification_expires = NULL
      WHERE id = ?`,
    [id],
  );
}

export function findRoleStatus(id) {
  return queryOne('SELECT role, is_active FROM accounts WHERE id = ? LIMIT 1', [id]);
}

export function findRole(id) {
  return queryOne('SELECT role FROM accounts WHERE id = ? LIMIT 1', [id]);
}

export function findPasswordHash(id) {
  return queryOne('SELECT password_hash FROM accounts WHERE id = ? LIMIT 1', [id]);
}

export function findConflict(username, email) {
  return queryOne(
    'SELECT username, email FROM accounts WHERE username = ? OR email = ? LIMIT 1',
    [username, email]
  );
}

export function usernameTaken(username, excludeId = null) {
  if (excludeId === null) {
    return queryOne('SELECT id FROM accounts WHERE username = ? LIMIT 1', [username]);
  }
  return queryOne(
    'SELECT id FROM accounts WHERE username = ? AND id <> ? LIMIT 1',
    [username, excludeId]
  );
}

export function usernameExists(username) {
  return queryOne('SELECT id FROM accounts WHERE username = ? LIMIT 1', [username]);
}

export function maxId() {
  return queryOne('SELECT MAX(id) AS n FROM accounts');
}

export function create({ username, email, passwordHash, firstName, lastName }) {
  return execute(
    `INSERT INTO accounts (username, email, password_hash, first_name, last_name, role, is_active)
     VALUES (?, ?, ?, ?, ?, 'user', 1)`,
    [username, email, passwordHash ?? null, firstName ?? null, lastName ?? null]
  );
}

export function touchLastLogin(id) {
  return execute('UPDATE accounts SET last_login = NOW() WHERE id = ?', [id]);
}

export function setPasswordHash(id, passwordHash) {
  return execute('UPDATE accounts SET password_hash = ?, updated_at = NOW() WHERE id = ?', [
    passwordHash,
    id,
  ]);
}

export function setUsername(id, username) {
  return execute('UPDATE accounts SET username = ?, updated_at = NOW() WHERE id = ?', [
    username,
    id,
  ]);
}

export async function list(search = '') {
  const base = `SELECT ${PUBLIC_COLUMNS} FROM accounts`;
  if (search === '') {
    return query(`${base} ORDER BY id ASC LIMIT 200`);
  }
  const like = `%${search}%`;
  return query(
    `${base}
       WHERE (username LIKE ? OR email LIKE ? OR first_name LIKE ? OR last_name LIKE ?)
       ORDER BY id ASC LIMIT 200`,
    [like, like, like, like]
  );
}

export async function setRoleStatus(id, { role = null, isActive = null } = {}) {
  const sets = [];
  const params = [];
  if (role !== null) {
    sets.push('role = ?');
    params.push(role);
  }
  if (isActive !== null) {
    sets.push('is_active = ?');
    params.push(isActive ? 1 : 0);
  }
  if (sets.length === 0) return null;
  params.push(id);
  return execute(`UPDATE accounts SET ${sets.join(', ')} WHERE id = ?`, params);
}

export function countActiveOwners() {
  return queryOne("SELECT COUNT(*) AS n FROM accounts WHERE role = 'owner' AND is_active = 1");
}
