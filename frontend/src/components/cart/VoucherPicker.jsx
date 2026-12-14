import { useCallback, useEffect, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { voucherApi } from '../../api/client';
import { voucherBadge, voucherMeta } from '../vouchers/voucherText';

export default function VoucherPicker({ discountClaim, shippingClaim, onSelectDiscount, onSelectShipping }) {
  const { t, language } = useLanguage();
  const [mine, setMine] = useState([]);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await voucherApi.mine();
      setMine(Array.isArray(data?.items) ? data.items : []);
      return Array.isArray(data?.items) ? data.items : [];
    } catch {
      setMine([]);
      return [];
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const applyCode = async (event) => {
    event.preventDefault();
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;
    setBusy(true);
    setError('');
    try {
      await voucherApi.claim(trimmed);
      const fresh = await load();
      const claim = fresh.find((row) => row.voucher?.code === trimmed && row.status === 'claimed');
      if (claim) {
        if (claim.voucher.type === 'shipping') onSelectShipping?.(claim);
        else onSelectDiscount?.(claim);
      }
      setCode('');
    } catch (err) {
      setError(err.message || t('vouchers.errors.voucher_not_found'));
    } finally {
      setBusy(false);
    }
  };

  const usable = mine.filter((claim) => claim.status === 'claimed');
  const discountOptions = usable.filter((claim) => claim.voucher?.type === 'discount');
  const shippingOptions = usable.filter((claim) => claim.voucher?.type === 'shipping');

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';

  const renderGroup = (labelKey, options, selected, onSelect) => (
    <div style={{ marginTop: '0.75rem' }}>
      <p style={{ color: muted, fontSize: '0.8rem', fontWeight: 600, margin: '0 0 0.45rem' }}>{t(labelKey)}</p>
      {options.length === 0 ? (
        <p style={{ color: muted, fontSize: '0.85rem', margin: 0 }}>{t('vouchers.noneSelected')}</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          {options.map((claim) => {
            const isSelected = selected?.id === claim.id;
            return (
              <button
                key={claim.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelect(isSelected ? null : claim)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '0.6rem', textAlign: 'left', width: '100%',
                  padding: '0.55rem 0.7rem', borderRadius: '0.45rem', cursor: 'pointer',
                  border: `1px solid ${isSelected ? 'var(--accent)' : border}`,
                  backgroundColor: isSelected ? 'var(--accent-soft)' : 'var(--bg)',
                  color: fg,
                }}
              >
                <span style={{ fontWeight: 700, color: 'var(--accent)', whiteSpace: 'nowrap' }}>
                  {voucherBadge(claim.voucher, t, language)}
                </span>
                <span style={{ minWidth: 0 }}>
                  <strong style={{ display: 'block', fontSize: '0.88rem' }}>{claim.voucher.title}</strong>
                  <span style={{ color: muted, fontSize: '0.78rem' }}>
                    {claim.voucher.code}{voucherMeta(claim.voucher, t, language) ? ` · ${voucherMeta(claim.voucher, t, language)}` : ''}
                  </span>
                </span>
                <span style={{ marginLeft: 'auto', color: muted, fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                  {isSelected ? t('vouchers.remove') : t('vouchers.apply')}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div>
      <p style={{ color: muted, fontSize: '0.85rem', margin: 0 }}>{t('vouchers.checkoutHint')}</p>
      <form onSubmit={applyCode} style={{ display: 'flex', gap: '0.5rem', marginTop: '0.6rem' }}>
        <input
          value={code}
          onChange={(event) => { setCode(event.target.value.toUpperCase()); setError(''); }}
          placeholder={t('vouchers.enterCode')}
          aria-label={t('vouchers.enterCode')}
          disabled={busy}
          style={{
            flex: 1, minWidth: 0, padding: '0.5rem 0.65rem', borderRadius: '0.45rem',
            border: `1px solid ${border}`, backgroundColor: 'var(--bg)', color: fg,
            fontFamily: 'inherit', textTransform: 'uppercase',
          }}
        />
        <button
          type="submit"
          className="btn-secondary"
          disabled={busy || !code.trim()}
          style={{ borderColor: border, color: fg }}
        >
          {t('vouchers.apply')}
        </button>
      </form>
      {error && <p role="alert" style={{ color: 'var(--danger)', fontSize: '0.85rem', margin: '0.45rem 0 0' }}>{error}</p>}
      {renderGroup('vouchers.discountVoucher', discountOptions, discountClaim, onSelectDiscount)}
      {renderGroup('vouchers.shippingVoucher', shippingOptions, shippingClaim, onSelectShipping)}
    </div>
  );
}
