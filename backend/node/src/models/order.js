import { execute, query, queryOne, withTransaction } from '../db.js';
import { fail } from '../http.js';
import { findForCheckout, incrementSales } from './product.js';

const ORDER_STATUSES = new Set(['pending', 'processing', 'shipped', 'delivered', 'cancelled']);

const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

/**
 * Create an order and its order_items in one transaction, re-reading prices
 * from the database and bumping sales_count per line. Returns the new order id.
 */
export function createCheckout({
  accountId,
  items,
  checkout,
  freeShippingThreshold,
  shippingFee,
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
        name: product.name,
        image: product.image ?? null,
        unitPrice: round2(unitPrice),
        lineTotal: round2(unitPrice * item.quantity),
      });
    }

    const subtotal = round2(lines.reduce((sum, line) => sum + line.lineTotal, 0));
    const shipping = subtotal >= freeShippingThreshold ? 0 : round2(shippingFee);
    const total = round2(subtotal + shipping);

    const [result] = await connection.execute(
      `INSERT INTO orders
         (account_id, total_amount, status, subtotal_amount, shipping_amount,
          payment_method, payment_status, currency, full_name, email, phone,
          address_line1, address_line2, city, region, postal_code, country, notes)
       VALUES (?, ?, 'pending', ?, ?, ?, 'unpaid', 'USD', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        accountId,
        total,
        subtotal,
        shipping,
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
