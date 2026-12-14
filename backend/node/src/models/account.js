import { execute, query, queryOne } from '../db.js';

// Every accounts query lives here. Routes pass values as `?` parameters so a
// request can never change the shape of the statement.
const PUBLIC_COLUMNS = `id, username, email, email_verified_at, nickname, phone, phone_verified_at,
       provider, first_name, last_name, profile_picture,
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
            pending_email, nickname, phone, phone_verified_at, pending_phone,
            phone_verification_code, phone_verification_expires, provider,
            password_hash, first_name, last_name, profile_picture,
            role, is_active, created_at, last_login
       FROM accounts WHERE id = ? LIMIT 1`,
    [id]
  );
}

export function setEmailVerification(id, pendingEmail, code) {
  return execute(
    `UPDATE accounts
        SET pending_email = ?, email_verification_code = ?,
            email_verification_expires = DATE_ADD(NOW(), INTERVAL 15 MINUTE)
      WHERE id = ?`,
    [pendingEmail, code, id],
  );
}

export function markEmailVerified(id) {
  return execute(
    `UPDATE accounts
        SET email = COALESCE(pending_email, email),
            email_verified_at = COALESCE(email_verified_at, NOW()),
            pending_email = NULL,
            email_verification_code = NULL, email_verification_expires = NULL
      WHERE id = ?`,
    [id],
  );
}

export function setPhoneVerification(id, pendingPhone, code) {
  return execute(
    `UPDATE accounts
        SET pending_phone = ?, phone_verification_code = ?,
            phone_verification_expires = DATE_ADD(NOW(), INTERVAL 15 MINUTE)
      WHERE id = ?`,
    [pendingPhone, code, id],
  );
}

export function markPhoneVerified(id) {
  return execute(
    `UPDATE accounts
        SET phone = COALESCE(pending_phone, phone),
            phone_verified_at = COALESCE(phone_verified_at, NOW()),
            pending_phone = NULL,
            phone_verification_code = NULL, phone_verification_expires = NULL
      WHERE id = ?`,
    [id],
  );
}

export function findByPhone(phone) {
  return queryOne('SELECT * FROM accounts WHERE phone = ? LIMIT 1', [phone]);
}

export function updateProfile(id, { nickname, firstName, lastName }) {
  return execute(
    'UPDATE accounts SET nickname = ?, first_name = ?, last_name = ? WHERE id = ?',
    [nickname, firstName, lastName, id],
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

export function create({ username, email, passwordHash, firstName, lastName, provider = 'local' }) {
  return execute(
    `INSERT INTO accounts (username, email, password_hash, first_name, last_name, role, is_active, provider)
     VALUES (?, ?, ?, ?, ?, 'user', 1, ?)`,
    [username, email, passwordHash ?? null, firstName ?? null, lastName ?? null, provider]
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
