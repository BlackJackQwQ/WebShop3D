import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import { creditsApi, membershipApi } from '../api/client';
import { formatPrice } from '../data/catalog';
import useDocumentTitle from '../hooks/useDocumentTitle';
import PageShell from '../components/layout/PageShell';
import AuthNotice from '../components/auth/AuthNotice';
import { voucherBadge } from '../components/vouchers/voucherText';

export default function CreditsPage() {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { user, ready } = useAuth();
  const isDark = theme === 'dark';

  useDocumentTitle(t('credits.title'));

  const [balance, setBalance] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [redemptions, setRedemptions] = useState([]);
  const [rewards, setRewards] = useState([]);
  const [membership, setMembership] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [busyReward, setBusyReward] = useState(null);

  const load = useCallback(async () => {
    try {
      const [creditsData, rewardsData, membershipData] = await Promise.all([
        user ? creditsApi.get().catch(() => null) : Promise.resolve(null),
        creditsApi.rewards().catch(() => ({ items: [] })),
        user ? membershipApi.me().catch(() => null) : Promise.resolve(null),
      ]);
      setMembership(membershipData?.membership ?? null);
      setBalance(Number(creditsData?.credits?.balance ?? 0));
      setTransactions(Array.isArray(creditsData?.transactions) ? creditsData.transactions : []);
      setRedemptions(Array.isArray(creditsData?.redemptions) ? creditsData.redemptions : []);
      setRewards(Array.isArray(rewardsData?.items) ? rewardsData.items : []);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const surface = 'var(--surface)';
  const accent = 'var(--accent)';

  const redeem = async (reward) => {
    setBusyReward(reward.id);
    setNotice(null);
    try {
      const data = await creditsApi.redeem(reward.id);
      setNotice({
        type: 'success',
        text: reward.kind === 'voucher' ? t('credits.voucherAdded') : t('credits.freebieReady'),
      });
      void data;
      await load();
    } catch (error) {
      setNotice({ type: 'error', text: error.message || t('credits.notEnough') });
    } finally {
      setBusyReward(null);
    }
  };

  const shell = (children) => (
    <PageShell wide eyebrow={t('credits.eyebrow')} title={t('credits.title')} subtitle={t('credits.subtitle')}>
      {children}
    </PageShell>
  );

  if (!ready) return shell(<p style={{ color: muted }}>{t('common.loading')}</p>);

  if (!user) {
    return shell(
      <div className="cart-empty panel" style={{ backgroundColor: surface, borderColor: border, color: muted }}>
        <p className="cart-empty__title" style={{ color: fg }}>{t('checkout.signInTitle')}</p>
        <p>{t('checkout.signInText')}</p>
        <Link to="/login" state={{ from: '/credits' }} className="btn-primary" style={{ backgroundColor: accent, color: 'var(--on-accent)' }}>
          {t('checkout.signIn')}
        </Link>
      </div>,
    );
  }

  const cardStyle = {
    backgroundColor: surface, borderColor: border,
    display: 'flex', gap: '0.7rem', alignItems: 'center', padding: '0.8rem 0.9rem',
  };

  return shell(
    <>
      {notice && <AuthNotice type={notice.type}>{notice.text}</AuthNotice>}

      <div className="panel" style={{ backgroundColor: surface, borderColor: border, padding: '1.1rem 1.25rem' }}>
        <span style={{ color: muted, fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
          {t('credits.balance')}
        </span>
        <strong style={{ display: 'block', color: fg, fontSize: '2rem', marginTop: '0.25rem' }}>
          {loading || balance === null ? '—' : balance.toLocaleString(language)}
          <span style={{ fontSize: '1rem', color: muted, marginLeft: '0.4rem' }}>{t('credits.unit')}</span>
        </strong>
        <p style={{ color: muted, fontSize: '0.85rem', margin: '0.4rem 0 0' }}>{t('credits.earnRule')}</p>
      </div>

      <h2 className="panel-title" style={{ color: fg, marginTop: '1.4rem' }}>{t('credits.rewards')}</h2>
      {rewards.length === 0 ? (
        <p style={{ color: muted }}>{t('credits.emptyRewards')}</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          {rewards.map((reward) => {
            const affordable = balance !== null && balance >= reward.credit_cost;
            const tierRank = { bronze: 0, silver: 1, gold: 2, diamond: 3 };
            const requiredTier = reward.min_tier || 'bronze';
            const locked = !membership?.subscription && (tierRank[membership?.tier || 'bronze'] ?? 0) < (tierRank[requiredTier] ?? 0);
            return (
              <li key={reward.id} className="panel" style={cardStyle}>
                <span className="discounts-row__badge" style={{ backgroundColor: 'var(--accent-soft)', color: accent }}>
                  {reward.kind === 'voucher' && reward.voucher
                    ? voucherBadge(reward.voucher, t, language)
                    : t('credits.freebieReward')}
                </span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <strong style={{ color: fg, display: 'block' }}>{reward.title}</strong>
                  <span style={{ color: muted, fontSize: '0.8rem' }}>
                    {reward.kind === 'freebie' && reward.product
                      ? `${reward.product.name} · ${formatPrice(reward.product.price, language)} · `
                      : `${t('credits.voucherReward')}${reward.voucher?.code ? ` · ${reward.voucher.code}` : ''} · `}
                    {t('credits.cost', { count: Number(reward.credit_cost).toLocaleString(language) })}
                    {requiredTier !== 'bronze' ? ` · ${locked ? t('membership.tierLocked', { tier: t(`membership.tiers.${requiredTier}`) }) : t('membership.requiresTier', { tier: t(`membership.tiers.${requiredTier}`) })}` : ''}
                  </span>
                </span>
                <button
                  type="button" className="btn-secondary" disabled={locked || !affordable || busyReward === reward.id}
                  onClick={() => redeem(reward)} style={{ borderColor: border, color: fg }}
                >
                  {busyReward === reward.id ? '…' : locked ? t('membership.tierLocked', { tier: t(`membership.tiers.${requiredTier}`) }) : affordable ? t('credits.redeem') : t('credits.notEnough')}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {redemptions.length > 0 && (
        <>
          <h2 className="panel-title" style={{ color: fg, marginTop: '1.4rem' }}>{t('credits.myRedemptions')}</h2>
          <ul className="analytics-status">
            {redemptions.map((redemption) => (
              <li key={redemption.id}>
                <span style={{ color: fg }}>
                  {redemption.title}
                  <span style={{ color: muted }}>
                    {' · '}{redemption.kind === 'freebie' && redemption.status === 'unused'
                      ? t('credits.unusedFreebie')
                      : t('credits.used')}
                  </span>
                </span>
                <strong style={{ color: muted }}>-{redemption.credits_spent} {t('credits.unit')}</strong>
              </li>
            ))}
          </ul>
        </>
      )}

      <section className="panel" style={{ backgroundColor: surface, borderColor: border, padding: '1.1rem 1.25rem', marginTop: '1rem' }}>
        <h2 className="panel-title" style={{ color: fg }}>{t('credits.transactions')}</h2>
        {transactions.length === 0 ? (
          <p style={{ color: muted }}>{t('credits.empty')}</p>
        ) : (
          <ul className="analytics-status">
            {transactions.map((tx) => (
              <li key={tx.id}>
                <span style={{ color: fg }}>
                  {t(`credits.types.${tx.type}`)}
                  <span style={{ color: muted }}>
                    {' · '}{String(tx.created_at || '').slice(0, 10)}{tx.note ? ` · ${tx.note}` : ''}
                  </span>
                </span>
                <strong style={{ color: Number(tx.amount) < 0 ? 'var(--danger)' : 'var(--success)' }}>
                  {Number(tx.amount) < 0 ? '−' : '+'}{Math.abs(Number(tx.amount)).toLocaleString(language)}
                </strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>,
  );
}
