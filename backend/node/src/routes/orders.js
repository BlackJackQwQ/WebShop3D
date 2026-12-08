import express from 'express';
import { pool, query, queryOne } from '../db.js';
import { requireAdmin, accountRole } from '../auth.js';
import {
  route, sendJson, fail, body, field, toInt, charLength, isValidEmail,
} from '../http.js';

const PAYMENT_METHODS = new Set(['cod']);
const ORDER_STATUSES = new Set(['pending', 'processing', 'shipped', 'delivered', 'cancelled']);
const PAYMENT_STATUSES = new Set(['unpaid', 'paid', 'refunded']);
const FREE_SHIPPING_THRESHOLD = 50;
const SHIPPING_FEE = 5;
const MAX_LINES = 50;
const MAX_QUANTITY = 99;

const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

function orderCode(id) {
  return `ORD-${String(id).padStart(5, '0')}`;
}

function mapOrder(row, items) {
  return {
    id: Number(row.id),
    code: orderCode(row.id),
    account_id: row.account_id === null || row.account_id === undefined ? null : Number(row.account_id),
    status: row.status || 'pending',
    payment_method: row.payment_method || 'cod',
    payment_status: row.payment_status || 'unpaid',
    subtotal: Number(row.subtotal_amount || 0),
    shipping_fee: Number(row.shipping_amount || 0),
    total: Number(row.total_amount || 0),
    currency: row.currency || 'USD',
    shipping_address: {
      full_name: row.full_name || '',
      email: row.email || '',
      phone: row.phone || '',
      address_line1: row.address_line1 || '',
      address_line2: row.address_line2 || null,
      city: row.city || '',
      region: row.region || null,
      postal_code: row.postal_code || null,
      country: row.country || '',
    },
    notes: row.notes || null,
    item_count: items.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
    items: items.map((item) => ({
      id: Number(item.id),
      product_id: item.product_id === null || item.product_id === undefined ? null : Number(item.product_id),
      name: item.product_name || `Product ${item.product_id ?? ''}`.trim(),
      image: item.product_image || null,
      unit_price: Number(item.price_at_purchase || 0),
      quantity: Number(item.quantity || 0),
      line_total: Number(item.line_total || 0),
    })),
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
  };
}

async function loadOrder(executor, id) {
  const [rows] = await executor.execute('SELECT * FROM orders WHERE id = ? LIMIT 1', [id]);
  const row = rows[0];
  if (!row) return null;

  const [items] = await executor.execute(
    'SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC',
    [id]
  );

  return mapOrder(row, items);
}

function parseItems(data) {
  if (!Array.isArray(data.items) || data.items.length === 0) {
    fail('Add at least one product to your order.', 422, { items: 'Your cart is empty.' });
  }
  if (data.items.length > MAX_LINES) {
    fail(`Orders can contain at most ${MAX_LINES} different products.`, 422, { items: 'Too many products.' });
  }

  const merged = new Map();

  for (const raw of data.items) {
    const productId = toInt(raw?.product_id ?? raw?.id);
    if (productId <= 0) {
      fail('One or more products are invalid.', 422, { items: 'Invalid product.' });
    }

    const quantity = Math.floor(Number(raw?.quantity ?? 0));
    if (!Number.isFinite(quantity) || quantity < 1) {
      fail('Product quantities must be 1 or more.', 422, { items: 'Invalid quantity.' });
    }

    merged.set(productId, Math.min(MAX_QUANTITY, (merged.get(productId) || 0) + quantity));
  }

  return [...merged.entries()].map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
}

function parseCheckout(data) {
  const source = data.shipping_address && typeof data.shipping_address === 'object'
    ? { ...data, ...data.shipping_address }
    : data;

  const fields = {};

  const text = (key, label, max, required = true) => {
    const value = field(source, key);
    if (required && value === '') {
      fields[key] = `${label} is required.`;
    } else if (charLength(value) > max) {
      fields[key] = `${label} must be at most ${max} characters.`;
    }
    return value;
  };

  const fullName = text('full_name', 'Full name', 100);
  const email = text('email', 'Email', 100);
  if (email !== '' && !isValidEmail(email)) {
    fields.email = 'Enter a valid email address.';
  }

  const phone = text('phone', 'Phone', 30);
  const digits = phone.replace(/\D/g, '');
  if (phone !== '' && (digits.length < 7 || digits.length > 15)) {
    fields.phone = 'Enter a valid phone number.';
  }

  const addressLine1 = text('address_line1', 'Address', 255);
  const addressLine2 = text('address_line2', 'Address line 2', 255, false);
  const city = text('city', 'City', 100);
  const region = text('region', 'State / Province', 100, false);
  const postalCode = text('postal_code', 'Postal code', 20, false);
  const country = text('country', 'Country', 100);
  const notes = text('notes', 'Order notes', 1000, false);

  const paymentMethod = field(source, 'payment_method') || 'cod';
  if (!PAYMENT_METHODS.has(paymentMethod)) {
    fields.payment_method = 'Choose a supported payment method.';
  }

  if (Object.keys(fields).length) {
    fail('Please fix the highlighted fields.', 422, fields);
  }

  return {
    fullName,
    email,
    phone,
    addressLine1,
    addressLine2,
    city,
    region,
    postalCode,
    country,
    notes,
    paymentMethod,
  };
}

async function accountRole(accountId) {
  const row = await queryOne('SELECT role FROM accounts WHERE id = ? LIMIT 1', [accountId]);
  return row?.role ? String(row.role) : '';
}

export function ordersRouter() {
  const router = express.Router();

  router.post('/orders', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);

    const data = await body(req);
    const items = parseItems(data);
    const checkout = parseCheckout(data);

    const connection = await pool.getConnection();
    let orderId = 0;

    try {
      await connection.beginTransaction();

      const lines = [];
      for (const item of items) {
        const [rows] = await connection.execute(
          'SELECT id, name, image, price FROM products WHERE id = ? LIMIT 1',
          [item.productId]
        );
        const product = rows[0];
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
      const shipping =
        subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : round2(SHIPPING_FEE);
      const total = round2(subtotal + shipping);

      const [result] = await connection.execute(
        `INSERT INTO orders
           (account_id, total_amount, status, subtotal_amount, shipping_amount,
            payment_method, payment_status, currency, full_name, email, phone,
            address_line1, address_line2, city, region, postal_code, country, notes)
         VALUES (?, ?, 'pending', ?, ?, ?, 'unpaid', 'USD', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          req.accountId,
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

      orderId = Number(result.insertId);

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

        await connection.execute(
          'UPDATE products SET sales_count = COALESCE(sales_count, 0) + ? WHERE id = ?',
          [line.quantity, line.productId]
        );
      }

      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    const order = await loadOrder(pool, orderId);
    if (!order) fail('Order could not be loaded after checkout.', 500);

    sendJson(res, { order }, 201);
  }));

  router.get('/orders', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);

    const limit = Math.min(50, Math.max(1, toInt(req.query.limit ?? 20)));
    const offset = Math.max(0, toInt(req.query.offset ?? 0));

    const countRow = await queryOne(
      'SELECT COUNT(*) AS n FROM orders WHERE account_id = ?',
      [req.accountId]
    );
    const total = Number(countRow?.n ?? 0);

    const rows = await query(
      `SELECT * FROM orders WHERE account_id = ?
       ORDER BY id DESC LIMIT ${limit} OFFSET ${offset}`,
      [req.accountId]
    );

    const orders = [];
    for (const row of rows) {
      const items = await query(
        'SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC',
        [row.id]
      );
      orders.push(mapOrder(row, items));
    }

    sendJson(res, { items: orders, total, limit, offset });
  }));

  router.get('/orders/:id', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);

    const id = toInt(req.params.id);
    if (id < 1) fail('Order not found.', 404);

    const row = await queryOne('SELECT * FROM orders WHERE id = ? LIMIT 1', [id]);
    if (!row) fail('Order not found.', 404);

    const isOwner = Number(row.account_id) === Number(req.accountId);
    if (!isOwner) {
      const role = await accountRole(req.accountId);
      if (!['admin', 'owner'].includes(role)) {
        fail('You cannot view this order.', 403);
      }
    }

    const order = await loadOrder(pool, id);
    if (!order) fail('Order not found.', 404);

    sendJson(res, { order });
  }));

  router.get('/admin/orders', route(async (req, res) => {
    await requireAdmin(req);

    const limit = Math.min(100, Math.max(1, toInt(req.query.limit ?? 50)));
    const offset = Math.max(0, toInt(req.query.offset ?? 0));
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const where = [];
    const params = [];

    if (statusFilter && ORDER_STATUSES.has(statusFilter)) {
      where.push('status = ?');
      params.push(statusFilter);
    }

    if (search) {
      const numericId = toInt(search.replace(/^ORD-/i, ''));
      if (numericId > 0 && /^((ORD-)?\d+)$/i.test(search)) {
        where.push('(id = ? OR full_name LIKE ? OR email LIKE ?)');
        params.push(numericId, `%${search}%`, `%${search}%`);
      } else {
        where.push('(full_name LIKE ? OR email LIKE ? OR phone LIKE ?)');
        params.push(`%${search}%`, `%${search}%`, `%${search}%`);
      }
    }

    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const countRow = await queryOne(`SELECT COUNT(*) AS n FROM orders ${whereSql}`, params);
    const total = Number(countRow?.n ?? 0);

    const rows = await query(
      `SELECT * FROM orders ${whereSql} ORDER BY id DESC LIMIT ${limit} OFFSET ${offset}`,
      params
    );

    const orders = [];
    for (const row of rows) {
      const items = await query(
        'SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC',
        [row.id]
      );
      orders.push(mapOrder(row, items));
    }

    sendJson(res, { items: orders, total, limit, offset });
  }));

  router.patch('/admin/orders/:id', route(async (req, res) => {
    await requireAdmin(req);

    const id = toInt(req.params.id);
    if (id < 1) fail('Order not found.', 404);

    const existing = await queryOne('SELECT * FROM orders WHERE id = ? LIMIT 1', [id]);
    if (!existing) fail('Order not found.', 404);

    const data = body(req);
    const updates = [];
    const params = [];

    if (data.status !== undefined) {
      const nextStatus = String(data.status).trim().toLowerCase();
      if (!ORDER_STATUSES.has(nextStatus)) {
        fail('Invalid order status.', 422, { status: 'Choose a valid order status.' });
      }
      updates.push('status = ?');
      params.push(nextStatus);
    }

    if (data.payment_status !== undefined) {
      const nextPaymentStatus = String(data.payment_status).trim().toLowerCase();
      if (!PAYMENT_STATUSES.has(nextPaymentStatus)) {
        fail('Invalid payment status.', 422, { payment_status: 'Choose a valid payment status.' });
      }
      updates.push('payment_status = ?');
      params.push(nextPaymentStatus);
    }

    if (!updates.length) {
      fail('Provide status or payment_status to update.', 422);
    }

    params.push(id);
    await pool.execute(`UPDATE orders SET ${updates.join(', ')} WHERE id = ?`, params);

    const order = await loadOrder(pool, id);
    sendJson(res, { order });
  }));

  return router;
}
