import { execute, query, queryOne } from '../db.js';
import { computeDiscount, ruleMatches } from '../discount.js';
import { listActive as listActiveRules } from './discount.js';

const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export function effectivePrice(product, rules) {
  const price = Number(product.price || 0);
  const discount = computeDiscount(
    [{ productId: Number(product.id), category: product.category ?? null, lineTotal: price }],
    rules,
  );
  return round2(price - discount);
}

export async function findProductRow(productId) {
  return queryOne('SELECT * FROM products WHERE id = ? LIMIT 1', [productId]);
}

export async function addItem(accountId, productId) {
  const product = await findProductRow(productId);
  if (!product) return null;
  const rules = await listActiveRules();
  const snapshot = effectivePrice(product, rules);
  await execute(
    `INSERT IGNORE INTO user_wishlist (account_id, product_id, price_at_add)
     VALUES (?, ?, ?)`,
    [accountId, productId, snapshot],
  );
  return snapshot;
}

export async function syncItems(accountId, productIds) {
  const unique = [...new Set((productIds || []).map((id) => Number(id)).filter((id) => id > 0))];
  for (const productId of unique) {
    await addItem(accountId, productId);
  }
  return listForAccount(accountId);
}

export function removeItem(accountId, productId) {
  return execute('DELETE FROM user_wishlist WHERE account_id = ? AND product_id = ?', [accountId, productId]);
}

export async function listForAccount(accountId) {
  const rows = await query(
    `SELECT w.account_id, w.product_id, w.price_at_add, w.created_at,
            p.name, p.price, p.category, p.image, p.stock, p.compare_at_price
       FROM user_wishlist w
       JOIN products p ON p.id = w.product_id
      WHERE w.account_id = ?
      ORDER BY w.created_at DESC`,
    [accountId],
  );
  const rules = await listActiveRules();
  return rows.map((row) => ({
    account_id: Number(row.account_id),
    product_id: Number(row.product_id),
    price_at_add: Number(row.price_at_add || 0),
    created_at: row.created_at ?? null,
    product: {
      id: Number(row.product_id),
      name: row.name || '',
      price: Number(row.price || 0),
      compare_at_price: row.compare_at_price === null || row.compare_at_price === undefined ? null : Number(row.compare_at_price),
      image: row.image || null,
      category: row.category || '',
      stock: Number(row.stock ?? 100),
    },
    current_price: effectivePrice(
      { id: row.product_id, price: row.price, category: row.category },
      rules,
    ),
  }));
}

/** Wishlist rows joined with product info — used by the price-watch job. */
export function rowsForPriceWatch() {
  return query(
    `SELECT w.account_id, w.product_id, w.price_at_add,
            p.name, p.price, p.category, p.stock
       FROM user_wishlist w
       JOIN products p ON p.id = w.product_id`,
  );
}

export function updateSnapshot(accountId, productId, price) {
  return execute(
    'UPDATE user_wishlist SET price_at_add = ? WHERE account_id = ? AND product_id = ?',
    [price, accountId, productId],
  );
}

export function accountsForProduct(productId) {
  return query('SELECT account_id FROM user_wishlist WHERE product_id = ?', [productId]);
}

/** Wishlist rows whose product matches a discount rule scope. */
export async function rowsMatchingRule(rule) {
  const rows = await query(
    `SELECT w.account_id, w.product_id, p.name, p.category
       FROM user_wishlist w
       JOIN products p ON p.id = w.product_id`,
  );
  return rows.filter((row) => ruleMatches(
    rule,
    { category: row.category ?? null, productId: Number(row.product_id) },
  ));
}
