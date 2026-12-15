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
const SORT_ORDERS = {
  featured: 'p.is_featured DESC, p.sales_count DESC, p.id DESC',
  newest: 'p.created_at DESC, p.id DESC',
  best: 'p.sales_count DESC, p.id DESC',
  deals: 'CASE WHEN p.compare_at_price > p.price THEN (p.compare_at_price - p.price) / p.compare_at_price ELSE 0 END DESC, p.id DESC',
  rating: 'p.rating DESC, p.review_count DESC, p.id DESC',
  'price-asc': 'p.price ASC, p.id DESC',
  'price-desc': 'p.price DESC, p.id DESC',
};

export async function search({
  search = '',
  category = null,
  limit = 24,
  offset = 0,
  sort = 'featured',
  minPrice = null,
  maxPrice = null,
  onSale = false,
} = {}) {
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

  if (onSale) {
    where.push('p.compare_at_price IS NOT NULL AND p.compare_at_price > p.price');
  }

  if (minPrice !== null && minPrice !== undefined && Number.isFinite(Number(minPrice))) {
    where.push('p.price >= ?');
    params.push(Number(minPrice));
  }

  if (maxPrice !== null && maxPrice !== undefined && Number.isFinite(Number(maxPrice))) {
    where.push('p.price <= ?');
    params.push(Number(maxPrice));
  }

  const sqlWhere = where.length ? ` WHERE ${where.join(' AND ')}` : '';
  const orderBy = SORT_ORDERS[sort] || SORT_ORDERS.featured;

  const countRow = await queryOne(`SELECT COUNT(*) AS n FROM products p${sqlWhere}`, params);
  const rows = await query(
    `${PRODUCT_SELECT}${sqlWhere} ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total: Number(countRow?.n ?? 0) };
}

export async function catalogStats() {
  const row = await queryOne(
    `SELECT COUNT(*) AS products,
            (SELECT COUNT(*) FROM categories) AS categories,
            COALESCE(SUM(CASE WHEN compare_at_price IS NOT NULL AND compare_at_price > price THEN 1 ELSE 0 END), 0) AS on_sale,
            AVG(NULLIF(rating, 0)) AS avg_rating
       FROM products`
  );
  return {
    products: Number(row?.products ?? 0),
    categories: Number(row?.categories ?? 0),
    on_sale: Number(row?.on_sale ?? 0),
    avg_rating: row?.avg_rating === null || row?.avg_rating === undefined ? null : Number(row.avg_rating),
  };
}

/** Reads one product inside a transaction connection (checkout pricing). */
export async function findForCheckout(executor, id) {
  const [rows] = await executor.execute(
    'SELECT id, name, image, price, category, stock FROM products WHERE id = ? LIMIT 1',
    [id]
  );
  return rows[0] ?? null;
}

export function create(payload) {
  return execute(
    `INSERT INTO products
       (name, price, compare_at_price, image, category, description,
        rating, review_count, is_featured, sales_count, stock, created_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL, 0, ?, 0, ?, NOW())`,
    [
      payload.name,
      payload.price,
      payload.compare_at_price,
      payload.image,
      payload.category,
      payload.description,
      payload.is_featured,
      payload.stock ?? 100,
    ]
  );
}

export function update(id, payload) {
  return execute(
    `UPDATE products SET name = ?, price = ?, compare_at_price = ?, image = ?, category = ?,
       description = ?, is_featured = ?, stock = ? WHERE id = ?`,
    [
      payload.name,
      payload.price,
      payload.compare_at_price,
      payload.image,
      payload.category,
      payload.description,
      payload.is_featured,
      payload.stock ?? 100,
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

export function adjustStock(executor, id, delta) {
  return executor.execute(
    'UPDATE products SET stock = GREATEST(stock + ?, 0) WHERE id = ?',
    [Math.trunc(Number(delta) || 0), id],
  );
}

export function adjustStockStandalone(id, delta) {
  return execute(
    'UPDATE products SET stock = GREATEST(stock + ?, 0) WHERE id = ?',
    [Math.trunc(Number(delta) || 0), id],
  );
}

export function incrementSales(executor, id, quantity) {
  return executor.execute(
    'UPDATE products SET sales_count = COALESCE(sales_count, 0) + ? WHERE id = ?',
    [quantity, id]
  );
}
