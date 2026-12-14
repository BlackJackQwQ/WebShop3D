/**
 * Storefront currency is Vietnamese đồng. Money is stored internally in USD
 * units and displayed converted at a fixed rate, rounded to nearest 1.000 ₫.
 * Keep VND_PER_USD in sync with frontend/src/data/catalog.js.
 */
export const VND_PER_USD = 26000;

export function toVnd(valueUsd) {
  const number = Number(valueUsd);
  if (!Number.isFinite(number)) return 0;
  return Math.round((number * VND_PER_USD) / 1000) * 1000;
}

export function formatVnd(valueUsd) {
  return `${toVnd(valueUsd).toLocaleString('vi-VN')} ₫`;
}
