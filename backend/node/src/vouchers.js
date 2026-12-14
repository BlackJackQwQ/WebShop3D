/**
 * Shopee-style voucher math (pure). Vouchers differ from auto discounts:
 * they are code-based, must be claimed by the shopper, never change
 * displayed storefront prices, and are only redeemed at checkout.
 *
 *   type 'discount': kind 'percent' | 'amount' off the merchandise total
 *                    (after auto discounts), optional max_discount cap.
 *   type 'shipping': kind 'free' (full delivery fee) | 'amount' (fixed off
 *                    the delivery fee).
 *
 * Order of operations: subtotal -> auto discounts -> discount voucher
 * (capped at what remains) -> shipping fee -> shipping voucher.
 * Mirrored in frontend/src/orders/pricing.js — keep in sync.
 */
import { matchingBase } from './discount.js';

export const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

/**
 * Evaluate a discount voucher against cart lines.
 * Returns { amount, error } — error is null when usable, amount 0 otherwise.
 */
export function evaluateDiscountVoucher(voucher, lines, { subtotal, remaining }) {
  if (!voucher) return { amount: 0, error: 'voucher_not_found' };
  if (Number(voucher.is_active ?? 1) !== 1) return { amount: 0, error: 'voucher_inactive' };
  if (voucher.type !== 'discount') return { amount: 0, error: 'voucher_wrong_type' };
  if (Number(voucher.min_spend || 0) > subtotal) return { amount: 0, error: 'voucher_min_spend' };

  const base = matchingBase(lines, voucher);
  if (base <= 0) return { amount: 0, error: 'voucher_no_matching_items' };

  const value = Number(voucher.value || 0);
  let amount = 0;
  if (voucher.kind === 'percent') {
    amount = base * (Math.min(value, 90) / 100);
    const cap = voucher.max_discount === null || voucher.max_discount === undefined
      ? null
      : Number(voucher.max_discount);
    if (cap !== null && Number.isFinite(cap) && cap > 0) amount = Math.min(amount, cap);
  } else if (voucher.kind === 'amount') {
    amount = Math.min(value, base);
  } else {
    return { amount: 0, error: 'voucher_invalid_kind' };
  }

  amount = round2(Math.min(amount, remaining, base));
  if (amount <= 0) return { amount: 0, error: 'voucher_no_value' };
  return { amount, error: null };
}

/**
 * Evaluate a shipping voucher against the delivery fee.
 * Returns { amount, error } — amount is the shipping discount granted.
 */
export function evaluateShippingVoucher(voucher, { subtotal, shippingFee }) {
  if (!voucher) return { amount: 0, error: 'voucher_not_found' };
  if (Number(voucher.is_active ?? 1) !== 1) return { amount: 0, error: 'voucher_inactive' };
  if (voucher.type !== 'shipping') return { amount: 0, error: 'voucher_wrong_type' };
  if (Number(voucher.min_spend || 0) > subtotal) return { amount: 0, error: 'voucher_min_spend' };
  if (!(shippingFee > 0)) return { amount: 0, error: 'voucher_free_shipping_already' };

  const value = Number(voucher.value || 0);
  const amount = voucher.kind === 'free' || !(value > 0)
    ? round2(shippingFee)
    : round2(Math.min(value, shippingFee));
  if (amount <= 0) return { amount: 0, error: 'voucher_no_value' };
  return { amount, error: null };
}
