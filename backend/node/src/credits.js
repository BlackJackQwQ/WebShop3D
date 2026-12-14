/**
 * Loyalty credit math. Credits are points, not cash: they are earned from
 * purchases and can only be redeemed for vouchers/freebies (never withdrawn
 * or spent as wallet balance).
 *
 * Earn rule: 5 credits per $1 of paid merchandise (subtotal after auto
 * discounts and discount vouchers, excluding shipping), floored.
 * Mirrored in frontend/src/orders/pricing.js — keep in sync.
 */
export const CREDITS_PER_DOLLAR = 5;

export function earnCreditsFor(paidMerchandise, multiplier = 1) {
  const amount = Number(paidMerchandise || 0);
  const mult = Number(multiplier || 1);
  if (!Number.isFinite(amount) || amount <= 0 || !(mult > 0)) return 0;
  return Math.floor(amount * CREDITS_PER_DOLLAR * mult);
}
