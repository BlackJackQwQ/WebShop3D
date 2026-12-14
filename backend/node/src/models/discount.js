import { execute, query, queryOne } from '../db.js';

export function listAll() {
  return query('SELECT * FROM discount_rules ORDER BY id DESC');
}

export function listActive() {
  return query(
    `SELECT * FROM discount_rules
      WHERE is_active = 1
        AND (starts_at IS NULL OR starts_at <= NOW())
        AND (ends_at IS NULL OR ends_at >= NOW())
      ORDER BY id ASC`
  );
}

export function findById(id) {
  return queryOne('SELECT * FROM discount_rules WHERE id = ? LIMIT 1', [id]);
}

export function create(payload) {
  return execute(
    `INSERT INTO discount_rules
       (name, type, scope_type, scope_value, value, max_discount, min_subtotal, starts_at, ends_at, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      payload.name,
      payload.type,
      payload.scopeType,
      payload.scopeValue,
      payload.value,
      payload.maxDiscount ?? null,
      payload.minSubtotal,
      payload.startsAt,
      payload.endsAt,
      payload.isActive ? 1 : 0,
    ]
  );
}

export function update(id, payload) {
  return execute(
    `UPDATE discount_rules
        SET name = ?, type = ?, scope_type = ?, scope_value = ?, value = ?, max_discount = ?,
            min_subtotal = ?, starts_at = ?, ends_at = ?, is_active = ?
      WHERE id = ?`,
    [
      payload.name,
      payload.type,
      payload.scopeType,
      payload.scopeValue,
      payload.value,
      payload.maxDiscount ?? null,
      payload.minSubtotal,
      payload.startsAt,
      payload.endsAt,
      payload.isActive ? 1 : 0,
      id,
    ]
  );
}

export function remove(id) {
  return execute('DELETE FROM discount_rules WHERE id = ?', [id]);
}
