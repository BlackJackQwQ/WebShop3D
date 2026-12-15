import express from 'express';
import { orderRepo, accountRepo, discountRepo, walletRepo, creditRepo, notificationRepo, productRepo } from '../models/index.js';
import { sendOrderPlacedEmail, sendOrderStatusEmail, sendMail } from '../mailer.js';
import { formatVnd } from '../money.js';
import { requireAdmin } from '../auth.js';
import { publish } from '../events.js';
import {
  route, sendJson, fail, body, field, toInt, charLength, isValidEmail,
} from '../http.js';

const PAYMENT_METHODS = new Set(['cod', 'wallet']);
const ORDER_STATUSES = new Set(['pending', 'processing', 'shipped', 'delivered', 'cancelled']);
const PAYMENT_STATUSES = new Set(['unpaid', 'paid', 'refunded']);
const FREE_SHIPPING_THRESHOLD = 1300000;
const SHIPPING_FEE = 130000;
const MAX_LINES = 50;
const MAX_QUANTITY = 99;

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
    discount: Number(row.discount_amount || 0),
    auto_discount: Number(row.auto_discount_amount || 0),
    voucher_discount: Number(row.voucher_discount_amount || 0),
    shipping_discount: Number(row.shipping_discount_amount || 0),
    discount_voucher_code: row.discount_voucher_code || null,
    shipping_voucher_code: row.shipping_voucher_code || null,
    credits_earned: Number(row.credits_earned || 0),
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

async function loadOrder(id) {
  const found = await orderRepo.findById(id);
  return found ? mapOrder(found.row, found.items) : null;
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
  const row = await accountRepo.findRole(accountId);
  return row?.role ? String(row.role) : '';
}

export function ordersRouter() {
  const router = express.Router();

  router.post('/orders', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);

    const buyer = await accountRepo.findById(req.accountId);
    if (!buyer?.email_verified_at) {
      fail('Please confirm your email before placing an order.', 422, { email: 'email_not_verified' });
    }

    const data = await body(req);
    const items = parseItems(data);
    const checkout = parseCheckout(data);

    const discountRules = await discountRepo.listActive();
    const { orderId, outOfStockProductIds } = await orderRepo.createCheckout({
      accountId: req.accountId,
      items,
      checkout,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
      shippingFee: SHIPPING_FEE,
      discountRules,
      discountClaimId: data.discount_claim_id ? toInt(data.discount_claim_id) : null,
      shippingClaimId: data.shipping_claim_id ? toInt(data.shipping_claim_id) : null,
      freebieRedemptionId: data.freebie_redemption_id ? toInt(data.freebie_redemption_id) : null,
    });

    const order = await loadOrder(orderId);
    if (!order) fail('Order could not be loaded after checkout.', 500);

    publish('admin', 'order.created', { orderId: order.id, code: order.code, total: order.total });
    publish('public', 'order.created', {});

    await notificationRepo.createNotification(req.accountId, {
      type: 'order.placed',
      titleKey: 'notifications.orderPlaced',
      vars: { code: order.code, total: formatVnd(order.total) },
      link: `/order/${order.id}`,
    });
    if (buyer?.email && buyer.email_verified_at) {
      await sendOrderPlacedEmail(buyer.email, order);
    }

    for (const productId of outOfStockProductIds || []) {
      const product = await productRepo.findDetail(productId).catch(() => null);
      await notificationRepo.notifyWishlistUsers(productId, {
        type: 'wishlist.out_of_stock',
        titleKey: 'notifications.wishlistOutOfStock',
        vars: { title: product?.name || '' },
        link: `/product/${productId}`,
        dedupeKey: `oos:${productId}:${new Date().toISOString().slice(0, 10)}`,
        prefKey: 'stock_alerts',
        emailFn: async (accountId) => {
          const a = await accountRepo.findById(accountId).catch(() => null);
          if (a?.email && a.email_verified_at) {
            await sendMail({
              to: a.email,
              subject: 'Out of stock: ' + (product?.name || ''),
              text: `${product?.name || 'An item you like'} is currently out of stock. We will notify you when it is back.`,
            });
          }
        },
      });
    }

    sendJson(res, { order }, 201);
  }));

  router.get('/orders', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);

    const limit = Math.min(50, Math.max(1, toInt(req.query.limit ?? 20)));
    const offset = Math.max(0, toInt(req.query.offset ?? 0));

    const { rows, total } = await orderRepo.listByAccount(req.accountId, limit, offset);

    const orders = [];
    for (const row of rows) {
      const items = await orderRepo.itemsForOrder(row.id);
      orders.push(mapOrder(row, items));
    }

    sendJson(res, { items: orders, total, limit, offset });
  }));

  router.get('/orders/stats', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);
    if (req.query.days !== undefined) {
      const days = Math.min(365, Math.max(1, toInt(req.query.days)));
      const stats = await orderRepo.userStatsByDay(req.accountId, days);
      sendJson(res, { stats });
      return;
    }
    const months = Math.min(12, Math.max(1, toInt(req.query.months ?? 6)));
    const stats = await orderRepo.userStats(req.accountId, months);
    sendJson(res, { stats });
  }));

  router.get('/orders/:id', route(async (req, res) => {
    if (!req.accountId) fail('Not authenticated.', 401);

    const id = toInt(req.params.id);
    if (id < 1) fail('Order not found.', 404);

    const row = await orderRepo.findRow(id);
    if (!row) fail('Order not found.', 404);

    const isOwner = Number(row.account_id) === Number(req.accountId);
    if (!isOwner) {
      const role = await accountRole(req.accountId);
      if (!['admin', 'owner'].includes(role)) {
        fail('You cannot view this order.', 403);
      }
    }

    const order = await loadOrder(id);
    if (!order) fail('Order not found.', 404);

    sendJson(res, { order });
  }));

  router.get('/admin/orders', route(async (req, res) => {
    await requireAdmin(req);

    const limit = Math.min(100, Math.max(1, toInt(req.query.limit ?? 50)));
    const offset = Math.max(0, toInt(req.query.offset ?? 0));
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const { rows, total } = await orderRepo.adminList({
      limit,
      offset,
      statusFilter,
      search,
    });

    const orders = [];
    for (const row of rows) {
      const items = await orderRepo.itemsForOrder(row.id);
      orders.push(mapOrder(row, items));
    }

    sendJson(res, { items: orders, total, limit, offset });
  }));

  router.patch('/admin/orders/:id', route(async (req, res) => {
    await requireAdmin(req);

    const id = toInt(req.params.id);
    if (id < 1) fail('Order not found.', 404);

    const existing = await orderRepo.findRow(id);
    if (!existing) fail('Order not found.', 404);

    const data = await body(req);
    const updates = {};

    if (data.status !== undefined) {
      const nextStatus = String(data.status).trim().toLowerCase();
      if (!ORDER_STATUSES.has(nextStatus)) {
        fail('Invalid order status.', 422, { status: 'Choose a valid order status.' });
      }
      updates.status = nextStatus;
    }

    if (data.payment_status !== undefined) {
      const nextPaymentStatus = String(data.payment_status).trim().toLowerCase();
      if (!PAYMENT_STATUSES.has(nextPaymentStatus)) {
        fail('Invalid payment status.', 422, { payment_status: 'Choose a valid payment status.' });
      }
      updates.paymentStatus = nextPaymentStatus;
    }

    if (!Object.keys(updates).length) {
      fail('Provide status or payment_status to update.', 422);
    }

    await orderRepo.update(id, updates);

    if (updates.status === 'cancelled' && existing.account_id !== null && existing.account_id !== undefined) {
      if (Number(existing.credits_earned || 0) > 0) {
        await creditRepo.revokeEarnedCredits(existing.account_id, Number(existing.credits_earned), id);
      }
      await creditRepo.releaseFreebieForOrder(id);

      if (existing.status !== 'cancelled') {
        const cancelledItems = await orderRepo.itemsForOrder(id);
        for (const item of cancelledItems) {
          const pid = item.product_id;
          if (!pid) continue;
          const before = await productRepo.findDetail(pid).catch(() => null);
          const beforeStock = Number(before?.stock ?? 0);
          await productRepo.adjustStockStandalone(pid, Number(item.quantity || 0));
          if (beforeStock === 0 && before) {
            await notificationRepo.notifyWishlistUsers(pid, {
              type: 'wishlist.back_in_stock',
              titleKey: 'notifications.wishlistBackInStock',
              vars: { title: before.name || '' },
              link: `/product/${pid}`,
              dedupeKey: `restock:${pid}:${new Date().toISOString().slice(0, 10)}`,
              prefKey: 'stock_alerts',
            });
          }
        }
      }
    }

    if (
      updates.status === 'cancelled'
      && existing.payment_method === 'wallet'
      && existing.payment_status === 'paid'
      && existing.account_id !== null && existing.account_id !== undefined
    ) {
      const refundTotal = Number(existing.total_amount || 0);
      if (refundTotal > 0) {
        const balance = await walletRepo.creditWallet(existing.account_id, refundTotal, {
          type: 'refund',
          orderId: id,
          note: 'Refund for cancelled order',
        });
        await orderRepo.update(id, { paymentStatus: 'refunded' });
        publish(`user:${existing.account_id}`, 'wallet.changed', { balance });
      }
    }

    const order = await loadOrder(id);
    if (order && existing.account_id !== null && existing.account_id !== undefined) {
      publish(`user:${existing.account_id}`, 'order.status', {
        orderId: order.id,
        code: order.code,
        status: order.status,
        payment_status: order.payment_status,
      });
      await notificationRepo.createNotification(existing.account_id, {
        type: 'order.status',
        titleKey: 'notifications.orderStatus',
        vars: { code: order.code, status: order.status },
        link: `/order/${order.id}`,
      });
      if (['shipped', 'delivered', 'cancelled'].includes(order.status)) {
        const buyer = await accountRepo.findById(existing.account_id).catch(() => null);
        if (buyer?.email && buyer.email_verified_at) {
          await sendOrderStatusEmail(buyer.email, order);
        }
      }
    }
    sendJson(res, { order });
  }));

  return router;
}
