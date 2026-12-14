import { formatPrice } from '../../data/catalog';

export function voucherBadge(voucher, t, language) {
  if (!voucher) return '';
  if (voucher.type === 'shipping') {
    return voucher.kind === 'free' || !(Number(voucher.value) > 0)
      ? t('vouchers.freeShipping')
      : t('vouchers.shippingAmountBadge', { value: formatPrice(voucher.value, language) });
  }
  return voucher.kind === 'percent'
    ? t('vouchers.percentBadge', { value: voucher.value })
    : t('vouchers.amountBadge', { value: formatPrice(voucher.value, language) });
}

export function voucherMeta(voucher, t, language) {
  const parts = [];
  if (Number(voucher?.min_spend) > 0) {
    parts.push(t('vouchers.minSpend', { value: formatPrice(voucher.min_spend, language) }));
  }
  if (voucher?.ends_at) {
    parts.push(t('vouchers.expires', { date: String(voucher.ends_at).slice(0, 10) }));
  }
  return parts.join(' · ');
}
