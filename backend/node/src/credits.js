/**
 * Loyalty credit math. Credits are points, not cash: they are earned from
 * purchases and can only be redeemed for vouchers/freebies (never withdrawn
 * or spent as wallet balance).
 *
 * Earn rule: 5 credits per 26.000 ₫ of paid merchandise (subtotal after auto
 * discounts and discount vouchers, excluding shipping), floored.
 * Mirrored in frontend/src/orders/pricing.js — keep in sync.
 */
export const CREDITS_PER_DOLLAR = 5;

export function earnCreditsFor(paidMerchandiseVnd, multiplier = 1) {
  const amount = Number(paidMerchandiseVnd || 0);
  const mult = Number(multiplier || 1);
  if (!Number.isFinite(amount) || amount <= 0 || !(mult > 0)) return 0;
  // 5 credits per 26.000 ₫ paid (the old $1 equivalent).
  return Math.floor((amount / 26000) * CREDITS_PER_DOLLAR * mult);
}
