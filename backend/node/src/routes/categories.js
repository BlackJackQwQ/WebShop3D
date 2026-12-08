import express from 'express';
import crypto from 'node:crypto';
import { query, queryOne, execute, pool } from '../db.js';
import { route, sendJson, fail, field, toInt, charLength, body } from '../http.js';
import { requireAdmin } from '../auth.js';

const CATEGORY_NAME_MAX = 100;
const CATEGORY_DESCRIPTION_MAX = 1000;

function categorySlugify(value) {
  const slug = String(value).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return (slug === '' ? 'category' : slug).slice(0, 90);
}

export function mapCategory(row) {
  return {
    id: Number(row.id),
    name_en: row.name_en,
    name_vi: row.name_vi ?? null,
    slug: row.slug,
    description: row.description ?? null,
    product_count: Number(row.product_count ?? 0),
  };
}

async function categoriesFind(id) {
  return queryOne(
    `SELECT c.id, c.name_en, c.name_vi, c.slug, c.description,
            (SELECT COUNT(*) FROM products p WHERE p.category = c.name_en) AS product_count
     FROM categories c WHERE c.id = ? LIMIT 1`,
    [id]
  );
}

async function categoriesValidate(data, current = null) {
  const nameEn = field(data, 'name_en');
  const nameVi = field(data, 'name_vi');
  const description = field(data, 'description');

  if (nameEn === '' || charLength(nameEn) > CATEGORY_NAME_MAX) {
    fail(`Category name must be 1-${CATEGORY_NAME_MAX} characters.`, 422, {
      name_en: 'Enter an English name.',
    });
  }
  if (nameVi !== '' && charLength(nameVi) > CATEGORY_NAME_MAX) {
    fail(`Vietnamese name must be at most ${CATEGORY_NAME_MAX} characters.`, 422, {
      name_vi: 'Vietnamese name is too long.',
    });
  }
  if (charLength(description) > CATEGORY_DESCRIPTION_MAX) {
    fail(`Description must be at most ${CATEGORY_DESCRIPTION_MAX} characters.`, 422, {
      description: 'Description is too long.',
    });
  }

  const duplicate = current
    ? await queryOne('SELECT id FROM categories WHERE name_en = ? AND id <> ? LIMIT 1', [nameEn, Number(current.id)])
    : await queryOne('SELECT id FROM categories WHERE name_en = ? LIMIT 1', [nameEn]);
  if (duplicate) {
    fail('A category with that English name already exists.', 422, {
      name_en: 'This name is already used.',
    });
  }

  return {
    name_en: nameEn,
    name_vi: nameVi !== '' ? nameVi : null,
    description: description !== '' ? description : null,
  };
}

async function categoryUniqueSlug(nameEn) {
  const base = categorySlugify(nameEn);
  let slug = base;
  let suffix = 2;
  while (true) {
    if (!(await queryOne('SELECT id FROM categories WHERE slug = ? LIMIT 1', [slug]))) return slug;
    slug = `${base.slice(0, 85)}-${suffix}`;
    suffix += 1;
    if (suffix > 999) return `${base.slice(0, 80)}-${crypto.randomBytes(4).toString('hex')}`;
  }
}

export function categoriesRouter() {
  const router = express.Router();

  router.get('/categories', route(async (_req, res) => {
    const rows = await query(
      `SELECT c.id, c.name_en, c.name_vi, c.slug, c.description,
              COUNT(p.id) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category = c.name_en
       GROUP BY c.id, c.name_en, c.name_vi, c.slug, c.description
       ORDER BY c.name_en ASC`
    );
    sendJson(res, { items: rows.map(mapCategory) });
  }));

  router.post('/categories/create', route(async (req, res) => {
    await requireAdmin(req);
    const fields = await categoriesValidate(await body(req));
    const slug = await categoryUniqueSlug(fields.name_en);

    const result = await execute(
      'INSERT INTO categories (name_en, name_vi, slug, description) VALUES (?, ?, ?, ?)',
      [fields.name_en, fields.name_vi, slug, fields.description]
    );

    const category = await categoriesFind(Number(result.insertId));
    sendJson(res, { created: true, category: category ? mapCategory(category) : null }, 201);
  }));

  router.post('/categories/update', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const id = toInt(data.id ?? 0);
    if (id <= 0) fail('Invalid category id.', 400);

    const current = await categoriesFind(id);
    if (!current) fail('Category not found.', 404);

    const fields = await categoriesValidate(data, current);
    const renamed = fields.name_en !== current.name_en;

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute(
        'UPDATE categories SET name_en = ?, name_vi = ?, description = ? WHERE id = ?',
        [fields.name_en, fields.name_vi, fields.description, id]
      );
      if (renamed) {
        await connection.execute('UPDATE products SET category = ? WHERE category = ?', [
          fields.name_en,
          current.name_en,
        ]);
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    const category = await categoriesFind(id);
    sendJson(res, { updated: true, category: category ? mapCategory(category) : null });
  }));

  router.post('/categories/delete', route(async (req, res) => {
    await requireAdmin(req);
    const data = await body(req);
    const id = toInt(data.id ?? 0);
    if (id <= 0) fail('Invalid category id.', 400);

    const current = await categoriesFind(id);
    if (!current) fail('Category not found.', 404);

    const count = Number(current.product_count ?? 0);
    if (count > 0) {
      fail(
        count === 1
          ? 'This category is used by 1 product. Move it first.'
          : `This category is used by ${count} products. Move them first.`,
        409,
        { product_count: String(count) }
      );
    }

    await execute('DELETE FROM categories WHERE id = ?', [id]);
    sendJson(res, { deleted: true, id });
  }));

  return router;
}
