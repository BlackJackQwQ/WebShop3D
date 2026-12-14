import { execute, query, queryOne, withTransaction } from '../db.js';
import { fail } from '../http.js';
import { computeAutoDiscount } from '../discount.js';
import { evaluateDiscountVoucher, evaluateShippingVoucher } from '../vouchers.js';
import { findClaimForUpdate, findVoucherForUpdate, markClaimUsed } from './voucher.js';
import { findForCheckout, incrementSales } from './product.js';

const ORDER_STATUSES = new Set(['pending', 'processing', 'shipped', 'delivered', 'cancelled']);

const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

/**
 * Create an order and its order_items in one transaction, re-reading prices
 * from the database and bumping sales_count per line. Returns the new order id.
 */
function voucherWindowOk(voucher) {
  const now = Date.now();
  if (voucher.starts_at && new Date(String(voucher.starts_at).replace(' ', 'T')).getTime() > now) return false;
  if (voucher.ends_at && new Date(String(voucher.ends_at).replace(' ', 'T')).getTime() < now) return false;
  return true;
}

export function createCheckout({
  accountId,
  items,
  checkout,
  freeShippingThreshold,
  shippingFee,
  discountRules = [],
  discountClaimId = null,
  shippingClaimId = null,
}) {
  return withTransaction(async (connection) => {
    const lines = [];

    for (const item of items) {
      const product = await findForCheckout(connection, item.productId);
      if (!product) {
        fail('One or more products are no longer available.', 422, {
          items: `Product ${item.productId} is not available.`,
        });
      }

      const unitPrice = Number(product.price);
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        fail('One or more products are not available for sale.', 422, {
          items: `Product ${item.productId} has no valid price.`,
        });
      }

      lines.push({
        productId: item.productId,
        quantity: item.quantity,
        category: product.category ?? null,
        name: product.name,
        image: product.image ?? null,
        unitPrice: round2(unitPrice),
        lineTotal: round2(unitPrice * item.quantity),
      });
    }

    const subtotal = round2(lines.reduce((sum, line) => sum + line.lineTotal, 0));
    const autoDiscount = computeAutoDiscount(lines, discountRules).total;
    const remaining = round2(subtotal - autoDiscount);
    const baseShipping = subtotal >= freeShippingThreshold ? 0 : round2(shippingFee);

    let voucherDiscount = 0;
    let discountVoucher = null;
    let discountClaim = null;
    if (discountClaimId) {
      discountClaim = await findClaimForUpdate(connection, discountClaimId, accountId);
      if (!discountClaim || discountClaim.status !== 'claimed') {
        fail('That discount voucher is no longer available.', 422, { voucher: 'voucher_not_claimed' });
      }
      discountVoucher = await findVoucherForUpdate(connection, discountClaim.voucher_id);
      if (!discountVoucher || Number(discountVoucher.is_active) !== 1 || !voucherWindowOk(discountVoucher)) {
        fail('That discount voucher is no longer available.', 422, { voucher: 'voucher_inactive' });
      }
      const evaluated = evaluateDiscountVoucher(discountVoucher, lines, { subtotal, remaining });
      if (evaluated.error) {
        fail('That discount voucher cannot be used for this order.', 422, { voucher: evaluated.error });
      }
      voucherDiscount = evaluated.amount;
    }

    let shippingDiscount = 0;
    let shippingVoucher = null;
    let shippingClaim = null;
    if (shippingClaimId) {
      shippingClaim = await findClaimForUpdate(connection, shippingClaimId, accountId);
      if (!shippingClaim || shippingClaim.status !== 'claimed') {
        fail('That shipping voucher is no longer available.', 422, { shipping_voucher: 'voucher_not_claimed' });
      }
      shippingVoucher = await findVoucherForUpdate(connection, shippingClaim.voucher_id);
      if (!shippingVoucher || Number(shippingVoucher.is_active) !== 1 || !voucherWindowOk(shippingVoucher)) {
        fail('That shipping voucher is no longer available.', 422, { shipping_voucher: 'voucher_inactive' });
      }
      const evaluated = evaluateShippingVoucher(shippingVoucher, { subtotal, shippingFee: baseShipping });
      if (evaluated.error) {
        fail('That shipping voucher cannot be used for this order.', 422, { shipping_voucher: evaluated.error });
      }
      shippingDiscount = evaluated.amount;
    }

    const discount = round2(autoDiscount + voucherDiscount);
    const shipping = round2(baseShipping - shippingDiscount);
    const total = round2(subtotal - discount + shipping);

    const [result] = await connection.execute(
      `INSERT INTO orders
         (account_id, total_amount, status, subtotal_amount, discount_amount, shipping_amount,
          auto_discount_amount, voucher_discount_amount, shipping_discount_amount,
          discount_voucher_id, shipping_voucher_id, discount_voucher_code, shipping_voucher_code,
          payment_method, payment_status, currency, full_name, email, phone,
          address_line1, address_line2, city, region, postal_code, country, notes)
       VALUES (?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unpaid', 'USD', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        accountId,
        total,
        subtotal,
        discount,
        shipping,
        autoDiscount,
        voucherDiscount,
        shippingDiscount,
        discountVoucher ? Number(discountVoucher.id) : null,
        shippingVoucher ? Number(shippingVoucher.id) : null,
        discountVoucher ? discountVoucher.code : null,
        shippingVoucher ? shippingVoucher.code : null,
        checkout.paymentMethod,
        checkout.fullName,
        checkout.email,
        checkout.phone,
        checkout.addressLine1,
        checkout.addressLine2 !== '' ? checkout.addressLine2 : null,
        checkout.city,
        checkout.region !== '' ? checkout.region : null,
        checkout.postalCode !== '' ? checkout.postalCode : null,
        checkout.country,
        checkout.notes !== '' ? checkout.notes : null,
      ]
    );

    const orderId = Number(result.insertId);

    for (const line of lines) {
      await connection.execute(
        `INSERT INTO order_items
           (order_id, product_id, quantity, price_at_purchase,
            product_name, product_image, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          line.productId,
          line.quantity,
          line.unitPrice,
          line.name,
          line.image,
          line.lineTotal,
        ]
      );

      await incrementSales(connection, line.productId, line.quantity);
    }

    if (discountClaim) {
      await markClaimUsed(connection, discountClaim.id, orderId, voucherDiscount, 0);
    }
    if (shippingClaim) {
      await markClaimUsed(connection, shippingClaim.id, orderId, 0, shippingDiscount);
    }

    return orderId;
  });
}

export function findRow(id) {
  return queryOne('SELECT * FROM orders WHERE id = ? LIMIT 1', [id]);
}

export function itemsForOrder(orderId) {
  return query('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC', [orderId]);
}

/** Returns { row, items } for one order, or null when it does not exist. */
export async function findById(id) {
  const row = await findRow(id);
  if (!row) return null;
  return { row, items: await itemsForOrder(id) };
}

export async function listByAccount(accountId, limit, offset) {
  const countRow = await queryOne(
    'SELECT COUNT(*) AS n FROM orders WHERE account_id = ?',
    [accountId]
  );
  const rows = await query(
    `SELECT * FROM orders WHERE account_id = ?
     ORDER BY id DESC LIMIT ? OFFSET ?`,
    [accountId, limit, offset]
  );
  return { rows, total: Number(countRow?.n ?? 0) };
}

export async function adminList({ limit, offset, statusFilter = '', search = '' }) {
  const where = [];
  const params = [];

  if (statusFilter && ORDER_STATUSES.has(statusFilter)) {
    where.push('status = ?');
    params.push(statusFilter);
  }

  if (search) {
    const numericId = Number.parseInt(String(search).replace(/^ORD-/i, ''), 10);
    if (Number.isFinite(numericId) && numericId > 0 && /^((ORD-)?\d+)$/i.test(search)) {
      where.push('(id = ? OR full_name LIKE ? OR email LIKE ?)');
      params.push(numericId, `%${search}%`, `%${search}%`);
    } else {
      where.push('(full_name LIKE ? OR email LIKE ? OR phone LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
  }

  const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const countRow = await queryOne(`SELECT COUNT(*) AS n FROM orders ${whereSql}`, params);
  const rows = await query(
    `SELECT * FROM orders ${whereSql} ORDER BY id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );

  return { rows, total: Number(countRow?.n ?? 0) };
}

export function update(id, { status = null, paymentStatus = null } = {}) {
  const sets = [];
  const params = [];

  if (status !== null) {
    sets.push('status = ?');
    params.push(status);
  }
  if (paymentStatus !== null) {
    sets.push('payment_status = ?');
    params.push(paymentStatus);
  }
  if (sets.length === 0) return null;

  params.push(id);
  return execute(`UPDATE orders SET ${sets.join(', ')} WHERE id = ?`, params);
}

export async function revenueByDay(days = 14) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 19)
    .replace('T', ' ');
  const rows = await query(
    `SELECT DATE(created_at) AS day, COUNT(*) AS orders, COALESCE(SUM(total_amount), 0) AS revenue
       FROM orders
      WHERE status <> 'cancelled' AND created_at >= ?
      GROUP BY DATE(created_at)
      ORDER BY day ASC`,
    [since]
  );
  return rows.map((row) => ({
    day: row.day ? String(row.day).slice(0, 10) : null,
    orders: Number(row.orders || 0),
    revenue: Number(row.revenue || 0),
  }));
}

export async function ordersByStatus() {
  const rows = await query(
    `SELECT status, COUNT(*) AS orders, COALESCE(SUM(total_amount), 0) AS revenue
       FROM orders
      GROUP BY status
      ORDER BY orders DESC`
  );
  return rows.map((row) => ({
    status: row.status || 'pending',
    orders: Number(row.orders || 0),
    revenue: Number(row.revenue || 0),
  }));
}

export async function topProducts(limit = 5) {
  const rows = await query(
    `SELECT oi.product_id, oi.product_name, SUM(oi.quantity) AS quantity, SUM(oi.line_total) AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
      WHERE o.status <> 'cancelled'
      GROUP BY oi.product_id, oi.product_name
      ORDER BY revenue DESC
      LIMIT ?`,
    [Math.min(20, Math.max(1, Number(limit) || 5))]
  );
  return rows.map((row) => ({
    product_id: row.product_id === null || row.product_id === undefined ? null : Number(row.product_id),
    name: row.product_name || '',
    quantity: Number(row.quantity || 0),
    revenue: Number(row.revenue || 0),
  }));
}

export async function totals() {
  const [orders, products, accounts] = await Promise.all([
    queryOne(
      `SELECT COALESCE(SUM(status <> 'cancelled'), 0) AS n,
              COUNT(*) AS total_all,
              COALESCE(SUM(status = 'pending'), 0) AS pending_orders,
              COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total_amount ELSE 0 END), 0) AS revenue
         FROM orders`
    ),
    queryOne(
      `SELECT COUNT(*) AS n,
              COALESCE(AVG(price), 0) AS avg_price,
              COALESCE(SUM(price), 0) AS catalogue_value,
              COALESCE(SUM(sales_count), 0) AS units_sold,
              AVG(NULLIF(rating, 0)) AS avg_rating,
              COALESCE(SUM(review_count), 0) AS review_count,
              COALESCE(SUM(is_featured), 0) AS featured_count,
              COALESCE(SUM(CASE WHEN compare_at_price IS NOT NULL AND compare_at_price > price THEN 1 ELSE 0 END), 0) AS on_sale_count
         FROM products`
    ),
    queryOne('SELECT COUNT(*) AS n FROM accounts'),
  ]);
  return {
    orders: Number(orders?.n ?? 0),
    orders_all: Number(orders?.total_all ?? 0),
    pending_orders: Number(orders?.pending_orders ?? 0),
    revenue: Number(orders?.revenue ?? 0),
    products: Number(products?.n ?? 0),
    accounts: Number(accounts?.n ?? 0),
    avg_price: Number(products?.avg_price ?? 0),
    catalogue_value: Number(products?.catalogue_value ?? 0),
    units_sold: Number(products?.units_sold ?? 0),
    avg_rating: products?.avg_rating === null || products?.avg_rating === undefined ? null : Number(products.avg_rating),
    review_count: Number(products?.review_count ?? 0),
    featured_count: Number(products?.featured_count ?? 0),
    on_sale_count: Number(products?.on_sale_count ?? 0),
  };
}
