/**
 * Storefront currency is Vietnamese đồng — money values are stored natively
 * in VND (one-time migration in db.js multiplied legacy USD values by
 * 26.000). Display rounds to the nearest 1.000 ₫.
 * Keep in sync with frontend/src/data/catalog.js.
 */
export const VND_PER_USD = 26000; // legacy reference only (migration rate)

export function toVnd(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.round(number / 1000) * 1000;
}

export function formatVnd(value) {
  return `${toVnd(value).toLocaleString('vi-VN')} ₫`;
}
