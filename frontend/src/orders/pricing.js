/** Shared cart/checkout pricing rules. Keep these in sync with orders.js. */
export const FREE_SHIPPING_THRESHOLD = 50;
export const SHIPPING_FEE = 5;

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

/**
 * Auto-discount total for cart items against active rules from the API.
 * Mirrors backend/node/src/discount.js — keep in sync.
 * Items: { id, category, price, quantity }
 */
export function applyDeals(items, rules = []) {
  const lines = (items || []).map(item => ({
    productId: item.id,
    category: item.category ?? null,
    lineTotal: roundMoney(Number(item.price || 0) * Number(item.quantity || 1)),
  }));
  const subtotal = roundMoney(lines.reduce((sum, line) => sum + line.lineTotal, 0));
  if (subtotal <= 0 || !rules.length) return 0;

  const matches = (rule, line) => {
    if (rule.scope_type === 'all') return true;
    if (rule.scope_type === 'category') return String(line.category ?? '') === String(rule.scope_value ?? '');
    if (rule.scope_type === 'product') return Number(line.productId) === Number(rule.scope_value);
    return false;
  };

  let discount = 0;
  for (const rule of rules) {
    const value = Number(rule.value || 0);
    if (!(value > 0)) continue;
    if (Number(rule.min_subtotal || 0) > subtotal) continue;
    if (rule.type === 'percent') {
      const rate = Math.min(value, 90) / 100;
      discount += lines.filter(line => matches(rule, line)).reduce((sum, line) => sum + line.lineTotal, 0) * rate;
    } else if (rule.type === 'amount') {
      discount += value;
    }
  }

  return roundMoney(Math.min(discount, subtotal));
}
