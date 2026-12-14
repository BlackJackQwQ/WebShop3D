import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import { voucherApi } from '../api/client';
import useDocumentTitle from '../hooks/useDocumentTitle';
import PageShell from '../components/layout/PageShell';
import { voucherBadge, voucherMeta } from '../components/vouchers/voucherText';

export default function VoucherCenterPage() {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const isDark = theme === 'dark';

  const [available, setAvailable] = useState([]);
  const [mine, setMine] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('usable');
  const [busyCode, setBusyCode] = useState('');
  const [notice, setNotice] = useState('');

  useDocumentTitle(t('vouchers.title'));

  const load = useCallback(async () => {
    try {
      const [avail, my] = await Promise.all([
        voucherApi.available().catch(() => ({ items: [] })),
        user ? voucherApi.mine().catch(() => ({ items: [] })) : Promise.resolve({ items: [] }),
      ]);
      setAvailable(Array.isArray(avail?.items) ? avail.items : []);
      setMine(Array.isArray(my?.items) ? my.items : []);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const claim = async (code) => {
    setBusyCode(code);
    setNotice('');
    try {
      await voucherApi.claim(code);
      await load();
    } catch (error) {
      setNotice(error.message || t('vouchers.errors.voucher_not_found'));
    } finally {
      setBusyCode('');
    }
  };

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const surface = 'var(--surface)';
  const accent = 'var(--accent)';

  const cardStyle = {
    backgroundColor: surface, borderColor: border,
    display: 'flex', gap: '0.7rem', alignItems: 'center', padding: '0.8rem 0.9rem',
  };

  const renderAvailable = (voucher) => (
    <li key={voucher.id} className="panel" style={cardStyle}>
      <span className="discounts-row__badge" style={{ backgroundColor: 'var(--accent-soft)', color: accent }}>
        {voucherBadge(voucher, t, language)}
      </span>
      <span style={{ minWidth: 0, flex: 1 }}>
        <strong style={{ color: fg, display: 'block' }}>{voucher.title}</strong>
        <span style={{ color: muted, fontSize: '0.8rem' }}>
          {voucher.code}{voucherMeta(voucher, t, language) ? ` · ${voucherMeta(voucher, t, language)}` : ''}
          {voucher.type === 'shipping' ? ` · ${t('vouchers.shippingVoucher')}` : ` · ${t('vouchers.discountVoucher')}`}
        </span>
      </span>
      {user ? (
        voucher.claimable ? (
          <button
            type="button" className="btn-secondary" disabled={busyCode === voucher.code}
            onClick={() => claim(voucher.code)}
            style={{ borderColor: border, color: fg }}
          >
            {busyCode === voucher.code ? '…' : t('vouchers.claim')}
          </button>
        ) : (
          <span style={{ color: muted, fontSize: '0.82rem' }}>{t('vouchers.claimed')}</span>
        )
      ) : (
        <Link to="/login" state={{ from: '/vouchers' }} className="btn-secondary" style={{ borderColor: border, color: fg }}>
          {t('vouchers.claim')}
        </Link>
      )}
    </li>
  );

  const walletItems = mine.filter((claim) => claim.status === tab);
  const tabs = [
    ['usable', t('vouchers.unused')],
    ['used', t('vouchers.used')],
    ['expired', t('vouchers.expired')],
  ];

  return (
    <PageShell wide eyebrow={t('vouchers.eyebrow')} title={t('vouchers.title')} subtitle={t('vouchers.subtitle')}>
      {notice && <p role="alert" style={{ color: 'var(--danger)' }}>{notice}</p>}

      <h2 className="panel-title" style={{ color: fg }}>{t('vouchers.claimable')}</h2>
      {loading ? (
        <p style={{ color: muted }}>{t('common.loading')}</p>
      ) : available.length === 0 ? (
        <p style={{ color: muted }}>{t('vouchers.emptyAvailable')}</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: '0 0 1.4rem', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          {available.map(renderAvailable)}
        </ul>
      )}

      {user && (
        <>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <h2 className="panel-title" style={{ color: fg, margin: 0 }}>{t('vouchers.myWallet')}</h2>
            <span style={{ flex: 1 }} />
            {tabs.map(([id, label]) => (
              <button
                key={id} type="button" onClick={() => setTab(id)} aria-pressed={tab === id}
                className={tab === id ? 'btn-primary' : 'btn-secondary'}
                style={tab === id
                  ? { backgroundColor: accent, color: 'var(--on-accent)' }
                  : { borderColor: border, color: fg }}
              >
                {label}
              </button>
            ))}
          </div>
          {walletItems.length === 0 ? (
            <p style={{ color: muted }}>{t('vouchers.emptyMine')}</p>
          ) : (
            <ul style={{ listStyle: 'none', margin: '0.7rem 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {walletItems.map((claim) => (
                <li key={claim.id} className="panel" style={cardStyle}>
                  <span className="discounts-row__badge" style={{ backgroundColor: 'var(--accent-soft)', color: accent }}>
                    {voucherBadge(claim.voucher, t, language)}
                  </span>
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <strong style={{ color: fg, display: 'block' }}>{claim.voucher.title}</strong>
                    <span style={{ color: muted, fontSize: '0.8rem' }}>
                      {claim.voucher.code}{voucherMeta(claim.voucher, t, language) ? ` · ${voucherMeta(claim.voucher, t, language)}` : ''}
                    </span>
                  </span>
                  {claim.status === 'claimed' && (
                    <Link to="/checkout" className="btn-primary" style={{ backgroundColor: accent, color: 'var(--on-accent)' }}>
                      {t('vouchers.apply')}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </PageShell>
  );
}
