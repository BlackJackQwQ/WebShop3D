import express from 'express';
import { productRepo, categoryRepo, discountRepo } from '../models/index.js';
import { computeDiscount } from '../discount.js';
import { route, sendJson, fail, field, toInt } from '../http.js';

const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

function applyActiveDeals(products, rules) {
  return products
    .map((product) => {
      const discount = computeDiscount(
        [{ productId: product.id, category: product.category, lineTotal: product.price || 0 }],
        rules,
      );
      return { product, discount };
    })
    .filter(({ discount }) => discount > 0)
    .sort((a, b) => {
      const aPct = a.product.price > 0 ? a.discount / a.product.price : 0;
      const bPct = b.product.price > 0 ? b.discount / b.product.price : 0;
      return bPct - aPct;
    })
    .map(({ product, discount }) => ({
      ...product,
      price: round2(product.price - discount),
      compare_at_price: product.price,
    }));
}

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
    stock: Number(row.stock ?? 100),
    created_at: row.created_at ?? null,
  };
}

export function productsRouter() {
  const router = express.Router();

  router.get('/catalog/stats', route(async (_req, res) => {
    const stats = await productRepo.catalogStats();
    // "On sale" follows the live discount rules, not stored compare-at prices.
    const rules = await discountRepo.listActive();
    if (rules.length) {
      const { rows } = await productRepo.search({ limit: 200, offset: 0 });
      stats.on_sale = applyActiveDeals(rows.map(moveProduct), rules).length;
    } else {
      stats.on_sale = 0;
    }
    res.setHeader('Cache-Control', 'public, max-age=30');
    sendJson(res, { stats });
  }));

  router.get('/products', route(async (req, res) => {
    const search = field(req.query, 'q');
    const category = field(req.query, 'category');
    const limit = Math.min(200, Math.max(1, toInt(req.query.limit ?? 24)));
    const offset = Math.max(0, toInt(req.query.offset ?? 0));
    const sort = field(req.query, 'sort') || 'featured';
    const onSale = req.query.sale === '1';
    const minPrice = req.query.min_price !== undefined && req.query.min_price !== ''
      ? Number(req.query.min_price)
      : null;
    const maxPrice = req.query.max_price !== undefined && req.query.max_price !== ''
      ? Number(req.query.max_price)
      : null;

    const categoryName = category === ''
      ? null
      : ((await categoryRepo.findNameBySlug(category))?.name_en ?? category);

    // Sale filtering and deals sorting are driven by live discount rules.
    if (onSale || sort === 'deals') {
      const rules = await discountRepo.listActive();
      const { rows } = await productRepo.search({
        search,
        category: categoryName,
        limit: 200,
        offset: 0,
        sort: 'featured',
        minPrice,
        maxPrice,
        onSale: false,
      });
      const deals = applyActiveDeals(rows.map(moveProduct), rules);
      res.setHeader('Cache-Control', 'public, max-age=30');
      sendJson(res, {
        items: deals.slice(offset, offset + limit),
        total: deals.length,
        limit,
        offset,
      });
      return;
    }

    const { rows, total } = await productRepo.search({
      search,
      category: categoryName,
      limit,
      offset,
      sort,
      minPrice,
      maxPrice,
      onSale: false,
    });

    res.setHeader('Cache-Control', 'public, max-age=30');
    sendJson(res, {
      items: rows.map(moveProduct),
      total,
      limit,
      offset,
    });
  }));

  router.get('/products/suggest', route(async (req, res) => {
    const search = field(req.query, 'q');
    if (search.length < 1) {
      sendJson(res, { items: [] });
      return;
    }
    const limit = Math.min(8, Math.max(1, toInt(req.query.limit ?? 6)));
    const { rows } = await productRepo.search({ search, limit, offset: 0 });
    const rules = await discountRepo.listActive();
    res.setHeader('Cache-Control', 'public, max-age=15');
    sendJson(res, {
      items: rows.map((row) => {
        const product = moveProduct(row);
        const discount = computeDiscount(
          [{ productId: product.id, category: product.category, lineTotal: product.price || 0 }],
          rules,
        );
        return {
          id: product.id,
          name: product.name,
          price: round2(product.price - discount),
          image: product.image,
          category: product.category,
        };
      }),
    });
  }));

  router.get('/products/:id', route(async (req, res) => {
    const id = toInt(req.params.id);
    if (id < 1) fail('Product not found.', 404);

    const row = await productRepo.findDetail(id);
    if (!row) fail('Product not found.', 404);

    sendJson(res, { item: moveProduct(row) });
  }));

  return router;
}
