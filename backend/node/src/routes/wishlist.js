import express from 'express';
import * as wishlistRepo from '../models/wishlist.js';
import { route, sendJson, fail, body, toInt } from '../http.js';

function requireAuth(req) {
  if (!req.accountId) fail('Not authenticated.', 401);
}

function mapItem(row) {
  return {
    product_id: row.product_id,
    price_at_add: row.price_at_add,
    current_price: row.current_price,
    created_at: row.created_at,
    product: row.product,
  };
}

export function wishlistRouter() {
  const router = express.Router();

  router.get('/wishlist', route(async (req, res) => {
    requireAuth(req);
    const items = await wishlistRepo.listForAccount(req.accountId);
    sendJson(res, { items: items.map(mapItem) });
  }));

  router.post('/wishlist/sync', route(async (req, res) => {
    requireAuth(req);
    const data = await body(req).catch(() => ({}));
    const items = await wishlistRepo.syncItems(req.accountId, data.ids || []);
    sendJson(res, { items: items.map(mapItem) });
  }));

  router.post('/wishlist', route(async (req, res) => {
    requireAuth(req);
    const data = await body(req);
    const productId = toInt(data.product_id ?? data.id ?? 0);
    if (productId < 1) fail('Invalid product.', 422, { product_id: 'Pick a product.' });
    const snapshot = await wishlistRepo.addItem(req.accountId, productId);
    if (snapshot === null) fail('Product not found.', 404);
    sendJson(res, { added: true, product_id: productId, price_at_add: snapshot }, 201);
  }));

  router.delete('/wishlist/:productId', route(async (req, res) => {
    requireAuth(req);
    const productId = toInt(req.params.productId);
    await wishlistRepo.removeItem(req.accountId, productId);
    sendJson(res, { removed: true, product_id: productId });
  }));

  return router;
}
