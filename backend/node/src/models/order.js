import { execute, query, queryOne, withTransaction } from '../db.js';
import { fail } from '../http.js';
import { computeAutoDiscount } from '../discount.js';
import { evaluateDiscountVoucher, evaluateShippingVoucher } from '../vouchers.js';
import { findClaimForUpdate, findVoucherForUpdate, markClaimUsed } from './voucher.js';
import { applyDelta } from './wallet.js';
import { earnCreditsFor } from '../credits.js';
import { applyCreditDelta, findFreebieForUpdate, markFreebieUsed } from './credits.js';
import { computeMembership } from './membership.js';
import { findForCheckout, incrementSales, adjustStock } from './product.js';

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
  freebieRedemptionId = null,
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

      const availableStock = product.stock === null || product.stock === undefined ? Infinity : Number(product.stock);
      if (item.quantity > availableStock) {
        fail('One or more products are out of stock.', 422, {
          items: `Product ${item.productId} is out of stock.`,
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
        stock: availableStock === Infinity ? null : availableStock,
      });
    }

    let freebieRedemption = null;
    if (freebieRedemptionId) {
      freebieRedemption = await findFreebieForUpdate(connection, freebieRedemptionId, accountId);
      if (!freebieRedemption) {
        fail('That freebie is no longer available.', 422, { freebie: 'Freebie not available.' });
      }
      const freebieProduct = await findForCheckout(connection, freebieRedemption.product_id);
      if (!freebieProduct) {
        fail('That freebie product is no longer available.', 422, { freebie: 'Freebie product unavailable.' });
      }
      lines.push({
        productId: freebieRedemption.product_id,
        quantity: 1,
        category: freebieProduct.category ?? null,
        name: freebieProduct.name,
        image: freebieProduct.image ?? null,
        unitPrice: 0,
        lineTotal: 0,
      });
    }

    const subtotal = round2(lines.reduce((sum, line) => sum + line.lineTotal, 0));
    const autoBreakdown = computeAutoDiscount(lines, discountRules);
    const autoDiscount = autoBreakdown.total;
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
    const membership = await computeMembership(accountId, connection);
    const creditsEarned = earnCreditsFor(round2(remaining - voucherDiscount), membership.effectiveMultiplier);

    const [result] = await connection.execute(
      `INSERT INTO orders
         (account_id, total_amount, status, subtotal_amount, discount_amount, shipping_amount,
          auto_discount_amount, voucher_discount_amount, shipping_discount_amount,
          discount_voucher_id, shipping_voucher_id, discount_voucher_code, shipping_voucher_code, credits_earned,
          payment_method, payment_status, currency, full_name, email, phone,
          address_line1, address_line2, city, region, postal_code, country, notes)
       VALUES (?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'USD', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
        creditsEarned,
        checkout.paymentMethod,
        checkout.paymentMethod === 'wallet' ? 'paid' : 'unpaid',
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
      await adjustStock(connection, line.productId, -line.quantity);
    }

    const outOfStockProductIds = [
      ...new Set(
        lines
          .filter((line) => line.stock !== null && line.stock - line.quantity <= 0 && line.stock > 0)
          .map((line) => line.productId),
      ),
    ];

    for (const entry of autoBreakdown.byRule) {
      if (!(entry.amount > 0)) continue;
      const rule = discountRules.find((candidate) => Number(candidate.id) === Number(entry.ruleId));
      await connection.execute(
        'INSERT INTO discount_applications (order_id, rule_id, rule_name, amount) VALUES (?, ?, ?, ?)',
        [orderId, entry.ruleId ?? null, rule?.name || '', entry.amount],
      );
    }

    if (discountClaim) {
      await markClaimUsed(connection, discountClaim.id, orderId, voucherDiscount, 0);
    }
    if (shippingClaim) {
      await markClaimUsed(connection, shippingClaim.id, orderId, 0, shippingDiscount);
    }

    if (freebieRedemption) {
      await markFreebieUsed(connection, freebieRedemption.id, orderId);
    }

    if (creditsEarned > 0) {
      await applyCreditDelta(connection, accountId, creditsEarned, {
        type: 'earn',
        orderId,
        note: 'Earned from order',
      });
    }

    if (checkout.paymentMethod === 'wallet') {
      await applyDelta(connection, accountId, -total, {
        type: 'payment',
        orderId,
        note: 'Order payment',
      });
    }

    return { orderId, outOfStockProductIds };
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

function sinceSql(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 19)
    .replace('T', ' ');
}

export async function discountsByDay(days = 14) {
  const rows = await query(
    `SELECT DATE(created_at) AS day, COUNT(*) AS applications, COALESCE(SUM(amount), 0) AS saved
       FROM discount_applications
      WHERE created_at >= ?
      GROUP BY DATE(created_at)
      ORDER BY day ASC`,
    [sinceSql(days)],
  );
  return rows.map((row) => ({
    day: row.day ? String(row.day).slice(0, 10) : null,
    applications: Number(row.applications || 0),
    saved: Number(row.saved || 0),
  }));
}

export async function salesByCategory() {
  const rows = await query(
    `SELECT COALESCE(p.category, '') AS category,
            COALESCE(SUM(oi.quantity), 0) AS units,
            COALESCE(SUM(oi.line_total), 0) AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       LEFT JOIN products p ON p.id = oi.product_id
      WHERE o.status <> 'cancelled'
      GROUP BY p.category
      ORDER BY revenue DESC`,
  );
  return rows.map((row) => ({
    category: row.category || '',
    units: Number(row.units || 0),
    revenue: Number(row.revenue || 0),
  }));
}

export async function discountRuleStats() {
  const rows = await query(
    `SELECT rule_id, rule_name, COUNT(*) AS applications, COALESCE(SUM(amount), 0) AS saved
       FROM discount_applications
      GROUP BY rule_id, rule_name
      ORDER BY saved DESC`,
  );
  return rows.map((row) => ({
    rule_id: row.rule_id === null || row.rule_id === undefined ? null : Number(row.rule_id),
    name: row.rule_name || '',
    applications: Number(row.applications || 0),
    saved: Number(row.saved || 0),
  }));
}

export async function recentDiscountApplications(limit = 8) {
  const rows = await query(
    `SELECT da.id, da.order_id, da.rule_id, da.rule_name, da.amount, da.created_at
       FROM discount_applications da
      ORDER BY da.id DESC
      LIMIT ?`,
    [Math.min(20, Math.max(1, Number(limit) || 8))],
  );
  return rows.map((row) => ({
    id: Number(row.id),
    order_id: Number(row.order_id),
    rule_id: row.rule_id === null || row.rule_id === undefined ? null : Number(row.rule_id),
    name: row.rule_name || '',
    amount: Number(row.amount || 0),
    created_at: row.created_at ?? null,
  }));
}

export async function voucherTotals() {
  const row = await queryOne(
    `SELECT COALESCE(SUM(CASE WHEN voucher_discount_amount > 0 THEN 1 ELSE 0 END), 0) AS discount_orders,
            COALESCE(SUM(voucher_discount_amount), 0) AS discount_saved,
            COALESCE(SUM(CASE WHEN shipping_voucher_id IS NOT NULL THEN 1 ELSE 0 END), 0) AS shipping_orders,
            COALESCE(SUM(shipping_discount_amount), 0) AS shipping_saved
       FROM orders
      WHERE status <> 'cancelled'`,
  );
  return {
    discount_orders: Number(row?.discount_orders || 0),
    discount_saved: Number(row?.discount_saved || 0),
    shipping_orders: Number(row?.shipping_orders || 0),
    shipping_saved: Number(row?.shipping_saved || 0),
  };
}

/** One shopper's own chart data: monthly spent/saved (last 6 months, filled) + totals. */
export async function userStats(accountId, months = 6) {
  const monthCount = Math.min(12, Math.max(1, Number(months) || 6));
  const [totalsRow, monthRows, statusRows, itemsRow] = await Promise.all([
    queryOne(
      `SELECT COUNT(*) AS orders,
              COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total_amount ELSE 0 END), 0) AS spent,
              COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN discount_amount + shipping_discount_amount ELSE 0 END), 0) AS saved
         FROM orders WHERE account_id = ?`,
      [accountId],
    ),
    query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS month,
              COALESCE(SUM(total_amount), 0) AS spent,
              COALESCE(SUM(discount_amount + shipping_discount_amount), 0) AS saved,
              COUNT(*) AS orders
         FROM orders
        WHERE account_id = ? AND status <> 'cancelled'
          AND created_at >= DATE_SUB(CURDATE(), INTERVAL ? MONTH)
        GROUP BY DATE_FORMAT(created_at, '%Y-%m')
        ORDER BY month ASC`,
      [accountId, monthCount],
    ),
    query(
      `SELECT status, COUNT(*) AS orders FROM orders WHERE account_id = ? GROUP BY status ORDER BY orders DESC`,
      [accountId],
    ),
    queryOne(
      `SELECT COALESCE(SUM(oi.quantity), 0) AS items
         FROM order_items oi JOIN orders o ON o.id = oi.order_id
        WHERE o.account_id = ? AND o.status <> 'cancelled'`,
      [accountId],
    ),
  ]);

  const byMonth = new Map(monthRows.map((row) => [String(row.month), row]));
  const spentByMonth = [];
  const now = new Date();
  for (let offset = monthCount - 1; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const row = byMonth.get(key);
    spentByMonth.push({
      month: key,
      spent: Number(row?.spent || 0),
      saved: Number(row?.saved || 0),
      orders: Number(row?.orders || 0),
    });
  }

  return {
    totals: {
      orders: Number(totalsRow?.orders || 0),
      spent: Number(totalsRow?.spent || 0),
      saved: Number(totalsRow?.saved || 0),
      items: Number(itemsRow?.items || 0),
    },
    spentByMonth,
    ordersByStatus: statusRows.map((row) => ({
      status: row.status || 'pending',
      orders: Number(row.orders || 0),
    })),
  };
}

/** One shopper's daily spent/saved series (zero-filled) for line charts. */
export async function userStatsByDay(accountId, days = 30) {
  const dayCount = Math.min(365, Math.max(1, Number(days) || 30));
  const [totalsRow, dayRows, statusRows, itemsRow] = await Promise.all([
    queryOne(
      `SELECT COUNT(*) AS orders,
              COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN total_amount ELSE 0 END), 0) AS spent,
              COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN discount_amount + shipping_discount_amount ELSE 0 END), 0) AS saved
         FROM orders WHERE account_id = ?`,
      [accountId],
    ),
    query(
      `SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day,
              COALESCE(SUM(total_amount), 0) AS spent,
              COALESCE(SUM(discount_amount + shipping_discount_amount), 0) AS saved,
              COUNT(*) AS orders
         FROM orders
        WHERE account_id = ? AND status <> 'cancelled' AND created_at >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
        GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
        ORDER BY day ASC`,
      [accountId, dayCount],
    ),
    query(
      `SELECT status, COUNT(*) AS orders FROM orders WHERE account_id = ? GROUP BY status ORDER BY orders DESC`,
      [accountId],
    ),
    queryOne(
      `SELECT COALESCE(SUM(oi.quantity), 0) AS items
         FROM order_items oi JOIN orders o ON o.id = oi.order_id
        WHERE o.account_id = ? AND o.status <> 'cancelled'`,
      [accountId],
    ),
  ]);

  const byDay = new Map(dayRows.map((row) => [String(row.day), row]));
  const keyOf = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const now = new Date();
  const byDaySeries = [];
  for (let offset = dayCount - 1; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    const key = keyOf(date);
    const row = byDay.get(key);
    byDaySeries.push({
      day: key,
      spent: Number(row?.spent || 0),
      saved: Number(row?.saved || 0),
      orders: Number(row?.orders || 0),
    });
  }

  return {
    totals: {
      orders: Number(totalsRow?.orders || 0),
      spent: Number(totalsRow?.spent || 0),
      saved: Number(totalsRow?.saved || 0),
      items: Number(itemsRow?.items || 0),
    },
    byDay: byDaySeries,
    ordersByStatus: statusRows.map((row) => ({
      status: row.status || 'pending',
      orders: Number(row.orders || 0),
    })),
  };
}
