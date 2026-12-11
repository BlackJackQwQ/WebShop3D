import { execute, query, queryOne } from '../db.js';

// node_sessions is internal; ids are 64-char hex produced by crypto.randomBytes.

export function findById(id) {
  return queryOne(
    'SELECT id, account_id, expires FROM node_sessions WHERE id = ? LIMIT 1',
    [id]
  );
}

export function insertForAccount(id, accountId, ttlSeconds) {
  return execute(
    `INSERT INTO node_sessions (id, account_id, expires) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND))
     ON DUPLICATE KEY UPDATE account_id = VALUES(account_id), expires = VALUES(expires)`,
    [id, accountId, ttlSeconds]
  );
}

export function replaceId(oldId, newId, ttlSeconds) {
  return execute(
    `UPDATE node_sessions SET id = ?, expires = DATE_ADD(NOW(), INTERVAL ? SECOND) WHERE id = ?`,
    [newId, ttlSeconds, oldId]
  );
}

export function insertNew(id, accountId, ttlSeconds) {
  return execute(
    `INSERT INTO node_sessions (id, account_id, expires) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? SECOND))`,
    [id, accountId, ttlSeconds]
  );
}

export function remove(id) {
  return execute('DELETE FROM node_sessions WHERE id = ?', [id]);
}

export function deleteOthersForAccount(accountId, keepId) {
  return execute('DELETE FROM node_sessions WHERE account_id = ? AND id <> ?', [accountId, keepId]);
}

export function deleteAllForAccount(accountId) {
  return execute('DELETE FROM node_sessions WHERE account_id = ?', [accountId]);
}

export function pruneExpired() {
  return query('DELETE FROM node_sessions WHERE expires < NOW()');
}
