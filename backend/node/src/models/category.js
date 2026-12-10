import { execute, query, queryOne, withTransaction } from '../db.js';

export function list() {
  return query(
    `SELECT c.id, c.name_en, c.name_vi, c.slug, c.description,
            COUNT(p.id) AS product_count
     FROM categories c
     LEFT JOIN products p ON p.category = c.name_en
     GROUP BY c.id, c.name_en, c.name_vi, c.slug, c.description
     ORDER BY c.name_en ASC`
  );
}

export function findById(id) {
  return queryOne(
    `SELECT c.id, c.name_en, c.name_vi, c.slug, c.description,
            (SELECT COUNT(*) FROM products p WHERE p.category = c.name_en) AS product_count
     FROM categories c WHERE c.id = ? LIMIT 1`,
    [id]
  );
}

export function findNameBySlug(slug) {
  return queryOne('SELECT name_en FROM categories WHERE slug = ? LIMIT 1', [slug]);
}

export function existsByName(nameEn, excludeId = null) {
  if (excludeId === null) {
    return queryOne('SELECT id FROM categories WHERE name_en = ? LIMIT 1', [nameEn]);
  }
  return queryOne('SELECT id FROM categories WHERE name_en = ? AND id <> ? LIMIT 1', [
    nameEn,
    excludeId,
  ]);
}

export function slugExists(slug) {
  return queryOne('SELECT id FROM categories WHERE slug = ? LIMIT 1', [slug]);
}

export function create({ nameEn, nameVi, slug, description }) {
  return execute(
    'INSERT INTO categories (name_en, name_vi, slug, description) VALUES (?, ?, ?, ?)',
    [nameEn, nameVi, slug, description]
  );
}

/**
 * Rename/update a category and move its products to the new name_en atomically.
 */
export function updateWithProducts(id, fields, previousNameEn) {
  return withTransaction(async (connection) => {
    await connection.execute(
      'UPDATE categories SET name_en = ?, name_vi = ?, description = ? WHERE id = ?',
      [fields.name_en, fields.name_vi, fields.description, id]
    );
    if (fields.name_en !== previousNameEn) {
      await connection.execute('UPDATE products SET category = ? WHERE category = ?', [
        fields.name_en,
        previousNameEn,
      ]);
    }
  });
}

export function deleteById(id) {
  return execute('DELETE FROM categories WHERE id = ?', [id]);
}
