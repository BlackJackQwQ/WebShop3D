import express from 'express';
import { reviewRepo } from '../models/index.js';
import { withTransaction } from '../db.js';
import { publish } from '../events.js';
import { route, sendJson, fail, body, toInt } from '../http.js';

function mapReview(row) {
  return {
    id: Number(row.id),
    product_id: Number(row.product_id),
    account_id: row.account_id === null || row.account_id === undefined ? null : Number(row.account_id),
    author_name: row.author_name || '',
    rating: Number(row.rating || 0),
    comment: row.comment ?? null,
    created_at: row.created_at ?? null,
  };
}

export function reviewsRouter() {
  const router = express.Router();

  router.get('/products/:id/reviews', route(async (req, res) => {
    const id = toInt(req.params.id);
    if (id < 1) fail('Product not found.', 404);

    const rows = await reviewRepo.listByProduct(id);
    sendJson(res, { items: rows.map(mapReview) });
  }));

  router.post('/products/:id/reviews', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);

    const id = toInt(req.params.id);
    if (id < 1) fail('Product not found.', 404);

    const data = await body(req);
    const rating = Math.floor(Number(data.rating));
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      fail('Please choose a rating from 1 to 5.', 422, { rating: 'Choose a rating from 1 to 5.' });
    }
    const comment = String(data.comment ?? '').trim();
    if (comment.length > 1000) {
      fail('Review is too long.', 422, { comment: 'Keep it under 1000 characters.' });
    }

    const aggregate = await withTransaction(async (connection) => {
      const [productRows] = await connection.execute(
        'SELECT id, rating, review_count, base_rating, base_review_count, base_initialized FROM products WHERE id = ? LIMIT 1',
        [id]
      );
      const product = productRows[0];
      if (!product) fail('Product not found.', 404);

      // Seed the stored aggregate as the base exactly once, so user reviews
      // blend with the existing rating instead of replacing it.
      if (!Number(product.base_initialized)) {
        await connection.execute(
          'UPDATE products SET base_rating = rating, base_review_count = review_count, base_initialized = 1 WHERE id = ?',
          [id]
        );
        product.base_rating = product.rating;
        product.base_review_count = product.review_count;
      }

      await reviewRepo.insertReview(connection, {
        productId: id,
        accountId: req.accountId,
        rating,
        comment: comment || null,
      });

      const [aggRows] = await connection.execute(
        'SELECT COALESCE(SUM(rating), 0) AS sum_rating, COUNT(*) AS n FROM reviews WHERE product_id = ?',
        [id]
      );
      const userCount = Number(aggRows[0]?.n ?? 0);
      const userSum = Number(aggRows[0]?.sum_rating ?? 0);
      const baseCount = Number(product.base_review_count || 0);
      const baseRating = Number(product.base_rating || 0);
      const totalCount = baseCount + userCount;
      const average = totalCount > 0
        ? Math.round((((baseRating * baseCount + userSum) / totalCount) + Number.EPSILON) * 100) / 100
        : rating;

      await connection.execute(
        'UPDATE products SET rating = ?, review_count = ? WHERE id = ?',
        [average, totalCount, id]
      );

      return { rating: average, review_count: totalCount };
    });

    publish('public', 'product.updated', { action: 'reviewed', id });
    sendJson(res, { created: true, aggregate }, 201);
  }));

  return router;
}
