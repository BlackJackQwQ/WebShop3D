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
