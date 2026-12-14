/** Shared cart/checkout pricing rules. Keep these in sync with the backend. */
export const FREE_SHIPPING_THRESHOLD = 1300000;
export const SHIPPING_FEE = 130000;

export function roundMoney(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.round((number + Number.EPSILON) * 100) / 100;
}

export function shippingFeeFor(subtotal) {
  const value = Number(subtotal);
  if (!Number.isFinite(value) || value <= 0) return 0;
  return value >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
}

export function orderTotal(subtotal) {
  return roundMoney(Number(subtotal || 0) + shippingFeeFor(subtotal));
}

function toLines(items) {
  return (items || []).map(item => ({
    productId: item.id,
    category: item.category ?? null,
    lineTotal: roundMoney(Number(item.price || 0) * Number(item.quantity || 1)),
  }));
}

function matches(rule, line) {
  if (rule.scope_type === 'all') return true;
  if (rule.scope_type === 'category') return String(line.category ?? '') === String(rule.scope_value ?? '');
  if (rule.scope_type === 'product') return Number(line.productId) === Number(rule.scope_value);
  return false;
}

function matchingBase(lines, rule) {
  return roundMoney(lines.filter(line => matches(rule, line)).reduce((sum, line) => sum + line.lineTotal, 0));
}

function capAmount(amount, rule) {
  const cap = rule.max_discount === null || rule.max_discount === undefined ? null : Number(rule.max_discount);
  return cap !== null && Number.isFinite(cap) && cap > 0 ? Math.min(amount, cap) : amount;
}

/**
 * Auto-discount total. Mirrors backend/node/src/discount.js.
 * Items: { id, category, price, quantity }
 */
export function applyDeals(items, rules = []) {
  const lines = toLines(items);
  const subtotal = roundMoney(lines.reduce((sum, line) => sum + line.lineTotal, 0));
  if (subtotal <= 0 || !rules.length) return 0;

  let discount = 0;
  for (const rule of rules) {
    const value = Number(rule.value || 0);
    if (!(value > 0)) continue;
    if (Number(rule.min_subtotal || 0) > subtotal) continue;
    const base = matchingBase(lines, rule);
    if (base <= 0) continue;
    let amount = 0;
    if (rule.type === 'percent') {
      amount = capAmount(base * (Math.min(value, 90) / 100), rule);
    } else if (rule.type === 'amount') {
      amount = Math.min(value, base);
    } else {
      continue;
    }
    discount += amount;
  }

  return roundMoney(Math.min(discount, subtotal));
}

/**
 * Voucher amounts. Mirrors backend/node/src/vouchers.js.
 * Voucher shape: { type, kind, scope_type, scope_value, value, max_discount, min_spend }
 */
export function discountVoucherAmount(items, voucher, remaining) {
  if (!voucher || voucher.type !== 'discount') return 0;
  const lines = toLines(items);
  const subtotal = roundMoney(lines.reduce((sum, line) => sum + line.lineTotal, 0));
  if (Number(voucher.min_spend || 0) > subtotal) return 0;
  const base = matchingBase(lines, voucher);
  if (base <= 0) return 0;
  let amount = 0;
  if (voucher.kind === 'percent') {
    amount = capAmount(base * (Math.min(Number(voucher.value || 0), 90) / 100), voucher);
  } else if (voucher.kind === 'amount') {
    amount = Math.min(Number(voucher.value || 0), base);
  }
  return roundMoney(Math.min(amount, remaining, base));
}

export function shippingVoucherAmount(voucher, subtotal, shippingFee) {
  if (!voucher || voucher.type !== 'shipping') return 0;
  if (Number(voucher.min_spend || 0) > Number(subtotal || 0)) return 0;
  if (!(shippingFee > 0)) return 0;
  const value = Number(voucher.value || 0);
  return roundMoney(voucher.kind === 'free' || !(value > 0) ? shippingFee : Math.min(value, shippingFee));
}

/** Loyalty credits earned: 5 per 26.000 ₫ paid merchandise. Mirrors backend credits.js. */
export const CREDITS_PER_DOLLAR = 5;
export function earnCreditsFor(paidMerchandiseVnd, multiplier = 1) {
  const amount = Number(paidMerchandiseVnd || 0);
  const mult = Number(multiplier || 1);
  if (!Number.isFinite(amount) || amount <= 0 || !(mult > 0)) return 0;
  return Math.floor((amount / 26000) * CREDITS_PER_DOLLAR * mult);
}

/** Full local breakdown mirroring the server order of operations. */
export function priceBreakdown(items, rules = [], { discountVoucher = null, shippingVoucher = null } = {}) {
  const lines = toLines(items);
  const subtotal = roundMoney(lines.reduce((sum, line) => sum + line.lineTotal, 0));
  const autoDiscount = applyDeals(items, rules);
  const remaining = roundMoney(subtotal - autoDiscount);
  const voucherDiscount = discountVoucherAmount(items, discountVoucher, remaining);
  const baseShipping = shippingFeeFor(subtotal);
  const shippingDiscount = shippingVoucherAmount(shippingVoucher, subtotal, baseShipping);
  const shipping = roundMoney(baseShipping - shippingDiscount);
  return {
    subtotal,
    autoDiscount,
    voucherDiscount,
    discount: roundMoney(autoDiscount + voucherDiscount),
    baseShipping,
    shippingDiscount,
    shipping,
    total: roundMoney(subtotal - autoDiscount - voucherDiscount + shipping),
  };
}
