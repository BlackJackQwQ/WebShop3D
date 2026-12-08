import express from 'express';
import { query, queryOne } from '../db.js';
import { route, sendJson, fail, field, toInt } from '../http.js';

const PRODUCT_SELECT = `SELECT p.*, c.slug AS category_slug,
       c.name_en AS category_name_en, c.name_vi AS category_name_vi
    FROM products p
    LEFT JOIN categories c ON c.name_en = p.category`;

export function moveProduct(row) {
  return {
    id: Number(row.id),
    name: row.name,
    price: row.price === null || row.price === undefined ? null : Number(row.price),
    compare_at_price:
      row.compare_at_price === null || row.compare_at_price === undefined
        ? null
        : Number(row.compare_at_price),
    image: row.image ?? null,
    category: row.category ?? null,
    category_slug: row.category_slug ?? null,
    category_name_en: row.category_name_en ?? row.category,
    category_name_vi: row.category_name_vi ?? null,
    description: row.description ?? null,
    rating: row.rating === null || row.rating === undefined ? null : Number(row.rating),
    review_count: Number(row.review_count ?? 0),
    is_featured: Number(row.is_featured ?? 0),
    sales_count: Number(row.sales_count ?? 0),
    created_at: row.created_at ?? null,
  };
}

export async function productFind(id) {
  return queryOne('SELECT id, name FROM products WHERE id = ? LIMIT 1', [id]);
}

export function productsRouter() {
  const router = express.Router();

  router.get('/products', route(async (req, res) => {
    const search = field(req.query, 'q');
    const category = field(req.query, 'category');
    const limit = Math.min(200, Math.max(1, toInt(req.query.limit ?? 24)));
    const offset = Math.max(0, toInt(req.query.offset ?? 0));

    const where = [];
    const params = [];

    if (search !== '') {
      where.push('(p.name LIKE ? OR p.description LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    if (category !== '') {
      const resolved = await queryOne('SELECT name_en FROM categories WHERE slug = ? LIMIT 1', [category]);
      where.push('p.category = ?');
      params.push(resolved?.name_en ?? category);
    }

    const sqlWhere = where.length ? ` WHERE ${where.join(' AND ')}` : '';

    const countRow = await queryOne(`SELECT COUNT(*) AS n FROM products p${sqlWhere}`, params);
    const total = Number(countRow?.n ?? 0);

    const rows = await query(
      `${PRODUCT_SELECT}${sqlWhere} ORDER BY p.id DESC LIMIT ${limit} OFFSET ${offset}`,
      params
    );

    sendJson(res, {
      items: rows.map(moveProduct),
      total,
      limit,
      offset,
    });
  }));

  router.get('/products/:id', route(async (req, res) => {
    const id = toInt(req.params.id);
    if (id < 1) fail('Product not found.', 404);

    const row = await queryOne(`${PRODUCT_SELECT} WHERE p.id = ? LIMIT 1`, [id]);
    if (!row) fail('Product not found.', 404);

    sendJson(res, { item: moveProduct(row) });
  }));

  return router;
}
