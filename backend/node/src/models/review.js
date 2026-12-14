import { query } from '../db.js';

export function listByProduct(productId) {
  return query(
    `SELECT r.id, r.product_id, r.account_id, r.rating, r.comment, r.created_at,
            a.username AS author_name
       FROM reviews r
       LEFT JOIN accounts a ON a.id = r.account_id
      WHERE r.product_id = ?
      ORDER BY r.created_at DESC, r.id DESC
      LIMIT 50`,
    [productId]
  );
}

export function insertReview(connection, { productId, accountId, rating, comment }) {
  return connection.execute(
    'INSERT INTO reviews (product_id, account_id, rating, comment) VALUES (?, ?, ?, ?)',
    [productId, accountId, rating, comment]
  );
}
