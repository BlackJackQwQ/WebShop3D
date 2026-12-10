import { execute, query, queryOne, withTransaction } from '../db.js';

const PRODUCT_SELECT = `SELECT p.*, c.slug AS category_slug,
       c.name_en AS category_name_en, c.name_vi AS category_name_vi
    FROM products p
    LEFT JOIN categories c ON c.name_en = p.category`;

export function findById(id) {
  return queryOne('SELECT id, name FROM products WHERE id = ? LIMIT 1', [id]);
}

export function findDetail(id) {
  return queryOne(`${PRODUCT_SELECT} WHERE p.id = ? LIMIT 1`, [id]);
}

/**
 * Product listing. `category` must already be resolved to a name_en by the
 * caller (the route resolves slugs through the category model first).
 */
export async function search({ search = '', category = null, limit = 24, offset = 0 } = {}) {
  const where = [];
  const params = [];

  if (search !== '') {
    where.push('(p.name LIKE ? OR p.description LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }

  if (category !== null && category !== undefined) {
    where.push('p.category = ?');
    params.push(category);
  }

  const sqlWhere = where.length ? ` WHERE ${where.join(' AND ')}` : '';

  const countRow = await queryOne(`SELECT COUNT(*) AS n FROM products p${sqlWhere}`, params);
  const rows = await query(
    `${PRODUCT_SELECT}${sqlWhere} ORDER BY p.id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total: Number(countRow?.n ?? 0) };
}

/** Reads one product inside a transaction connection (checkout pricing). */
export async function findForCheckout(executor, id) {
  const [rows] = await executor.execute(
    'SELECT id, name, image, price FROM products WHERE id = ? LIMIT 1',
    [id]
  );
  return rows[0] ?? null;
}

export function create(payload) {
  return execute(
    `INSERT INTO products
       (name, price, compare_at_price, image, category, description,
        rating, review_count, is_featured, sales_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL, 0, ?, 0, NOW())`,
    [
      payload.name,
      payload.price,
      payload.compare_at_price,
      payload.image,
      payload.category,
      payload.description,
      payload.is_featured,
    ]
  );
}

export function update(id, payload) {
  return execute(
    `UPDATE products SET name = ?, price = ?, compare_at_price = ?, image = ?, category = ?,
       description = ?, is_featured = ? WHERE id = ?`,
    [
      payload.name,
      payload.price,
      payload.compare_at_price,
      payload.image,
      payload.category,
      payload.description,
      payload.is_featured,
      id,
    ]
  );
}

export function countOrderItems(id) {
  return queryOne('SELECT COUNT(*) AS n FROM order_items WHERE product_id = ?', [id]);
}

/** Remove a product plus its cart/review rows in one transaction. */
export function deleteWithRelations(id) {
  return withTransaction(async (connection) => {
    await connection.execute('DELETE FROM cart_items WHERE product_id = ?', [id]);
    await connection.execute('DELETE FROM reviews WHERE product_id = ?', [id]);
    await connection.execute('DELETE FROM products WHERE id = ?', [id]);
  });
}

export function incrementSales(executor, id, quantity) {
  return executor.execute(
    'UPDATE products SET sales_count = COALESCE(sales_count, 0) + ? WHERE id = ?',
    [quantity, id]
  );
}
