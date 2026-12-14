import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import { membershipApi, creditsApi, walletApi } from '../api/client';
import { formatPrice } from '../data/catalog';
import useDocumentTitle from '../hooks/useDocumentTitle';
import PageShell from '../components/layout/PageShell';
import AuthNotice from '../components/auth/AuthNotice';
import { voucherBadge } from '../components/vouchers/voucherText';

const TIER_COLORS = {
  bronze: '#a9713f',
  silver: '#7d8aa0',
  gold: '#c9a227',
  diamond: 'var(--accent)',
};
const TIER_RANK = { bronze: 0, silver: 1, gold: 2, diamond: 3 };

const formatVnd = (value) => `${Number(value || 0).toLocaleString('vi-VN')} ₫`;

export default function MembershipPage() {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { user, ready } = useAuth();
  const isDark = theme === 'dark';

  useDocumentTitle(t('membership.title'));

  const [membership, setMembership] = useState(null);
  const [history, setHistory] = useState([]);
  const [plans, setPlans] = useState([]);
  const [rewards, setRewards] = useState([]);
  const [creditsBalance, setCreditsBalance] = useState(0);
  const [walletBalance, setWalletBalance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const [meData, plansData, rewardsData, creditsData, walletData] = await Promise.all([
        user ? membershipApi.me().catch(() => null) : Promise.resolve(null),
        membershipApi.plans().catch(() => ({ items: [] })),
        creditsApi.rewards().catch(() => ({ items: [] })),
        user ? creditsApi.get().catch(() => null) : Promise.resolve(null),
        user ? walletApi.get().catch(() => null) : Promise.resolve(null),
      ]);
      setMembership(meData?.membership ?? null);
      setHistory(Array.isArray(meData?.history) ? meData.history : []);
      setPlans(Array.isArray(plansData?.items) ? plansData.items : []);
      setRewards(Array.isArray(rewardsData?.items) ? rewardsData.items : []);
      setCreditsBalance(Number(creditsData?.credits?.balance || 0));
      setWalletBalance(walletData?.wallet ? Number(walletData.wallet.balance || 0) : null);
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

  const tierName = (id) => t(`membership.tiers.${id || 'bronze'}`);
  const currentTier = membership?.tier || 'bronze';
  const currentRank = TIER_RANK[currentTier] ?? 0;
  const hasVip = Boolean(membership?.subscription);
  const nextTier = membership?.next_tier || null;
  const progress = nextTier
    ? Math.min(100, Math.round((Number(membership.spent_vnd_30d || 0) / Math.max(1, nextTier.min_vnd)) * 100))
    : 100;

  const buyPlan = async (plan) => {
    setBusyId(`plan-${plan.id}`);
    setNotice(null);
    try {
      await membershipApi.subscribe(plan.id);
      setNotice({ type: 'success', text: t('notifications.vipSubscribed', { title: plan.title }) });
      await load();
    } catch (error) {
      setNotice({ type: 'error', text: error.message });
    } finally {
      setBusyId(null);
    }
  };

  const redeemReward = async (reward) => {
    setBusyId(`reward-${reward.id}`);
    setNotice(null);
    try {
      await creditsApi.redeem(reward.id);
      setNotice({
        type: 'success',
        text: reward.kind === 'voucher' ? t('credits.voucherAdded') : t('credits.freebieReady'),
      });
      await load();
    } catch (error) {
      setNotice({ type: 'error', text: error.message });
    } finally {
      setBusyId(null);
    }
  };

  const shell = (children) => (
    <PageShell wide eyebrow={t('membership.eyebrow')} title={t('membership.title')} subtitle={t('membership.subtitle')}>
      {children}
    </PageShell>
  );

  if (!ready) return shell(<p style={{ color: muted }}>{t('common.loading')}</p>);

  if (!user) {
    return shell(
      <div className="cart-empty panel" style={{ backgroundColor: surface, borderColor: border, color: muted }}>
        <p className="cart-empty__title" style={{ color: fg }}>{t('checkout.signInTitle')}</p>
        <p>{t('checkout.signInText')}</p>
        <Link to="/login" state={{ from: '/vip' }} className="btn-primary" style={{ backgroundColor: accent, color: 'var(--on-accent)' }}>
          {t('checkout.signIn')}
        </Link>
      </div>,
    );
  }

  if (loading || !membership) return shell(<p style={{ color: muted }}>{t('common.loading')}</p>);

  const cardStyle = {
    backgroundColor: surface, borderColor: border,
    display: 'flex', gap: '0.7rem', alignItems: 'center', padding: '0.8rem 0.9rem',
  };

  return shell(
    <>
      {notice && <AuthNotice type={notice.type}>{notice.text}</AuthNotice>}

      <section className="panel" style={{ backgroundColor: surface, borderColor: border, padding: '1.2rem 1.3rem' }}>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <span
            aria-hidden="true"
            style={{
              width: '64px', height: '64px', borderRadius: '50%', flexShrink: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              backgroundColor: TIER_COLORS[currentTier], color: '#fff', fontSize: '1.6rem', fontWeight: 800,
            }}
          >
            ◆
          </span>
          <div style={{ minWidth: 0 }}>
            <span style={{ color: muted, fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              {t('membership.currentTier')}
            </span>
            <strong style={{ display: 'block', color: TIER_COLORS[currentTier], fontSize: '1.7rem', lineHeight: 1.15 }}>
              {tierName(currentTier)}
            </strong>
            <span style={{ color: muted, fontSize: '0.85rem' }}>
              {t('membership.spent30d')}: <strong style={{ color: fg }}>{formatVnd(membership.spent_vnd_30d)}</strong>
              {' · '}{formatPrice(membership.spent_usd_30d, language)}
            </span>
          </div>
          <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
            <span style={{ color: muted, fontSize: '0.78rem' }}>{t('membership.effectiveMultiplier')}</span>
            <strong style={{ display: 'block', color: fg, fontSize: '1.3rem' }}>x{membership.effective_multiplier}</strong>
            <span style={{ color: muted, fontSize: '0.8rem' }}>
              {t('credits.title')}: {creditsBalance.toLocaleString(language)} {t('credits.unit')}
            </span>
          </div>
        </div>

        <div style={{ marginTop: '1rem' }}>
          {nextTier ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: muted }}>
                <span>{t('membership.progressToNext', { tier: tierName(nextTier.id) })}</span>
                <span>{t('membership.remainingToNext', { amount: formatVnd(nextTier.remaining_vnd), tier: tierName(nextTier.id) })}</span>
              </div>
              <div className="analytics-bar-track" style={{ height: '10px', marginTop: '0.4rem' }}>
                <span className="analytics-bar-fill" style={{ width: `${Math.max(2, progress)}%`, backgroundColor: TIER_COLORS[nextTier.id] }} />
              </div>
            </>
          ) : (
            <p style={{ color: 'var(--success)', margin: '0.6rem 0 0', fontWeight: 600 }}>{t('membership.topTier')}</p>
          )}
        </div>

        <p style={{ color: muted, fontSize: '0.85rem', margin: '0.8rem 0 0' }}>
          {hasVip
            ? `${t('membership.vipActive', { date: String(membership.subscription.expires_at || '').slice(0, 10) })} · ${t('membership.vipBonus', { bonus: membership.subscription.bonus_multiplier })}`
            : t('membership.notVip')}
        </p>
      </section>

      <h2 className="panel-title" style={{ color: fg, marginTop: '1.4rem' }}>{t('membership.tiersTable')}</h2>
      <section className="panel" style={{ backgroundColor: surface, borderColor: border, padding: '0.6rem 1.1rem' }}>
        <ul className="analytics-status" style={{ margin: 0 }}>
          {(membership.tiers || []).map((tier) => (
            <li key={tier.id}>
              <span style={{ color: fg }}>
                <span aria-hidden="true" style={{ color: TIER_COLORS[tier.id], marginRight: '0.4rem' }}>◆</span>
                <strong>{tierName(tier.id)}</strong>
                <span style={{ color: muted }}> · {t('membership.minSpend')}: {formatVnd(tier.min_vnd)}</span>
              </span>
              <strong style={{ color: fg }}>x{tier.multiplier}</strong>
            </li>
          ))}
        </ul>
      </section>

      <h2 className="panel-title" style={{ color: fg, marginTop: '1.4rem' }}>{t('membership.vipTitle')}</h2>
      <p style={{ color: muted, marginTop: 0 }}>{t('membership.walletForPlan')}</p>
      {plans.length === 0 ? (
        <p style={{ color: muted }}>{t('credits.emptyRewards')}</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          {plans.map((plan) => {
            const insufficient = walletBalance !== null && walletBalance < Number(plan.price_usd || 0);
            return (
              <li key={plan.id} className="panel" style={cardStyle}>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <strong style={{ color: fg, display: 'block' }}>{plan.title}</strong>
                  <span style={{ color: muted, fontSize: '0.8rem' }}>
                    {formatPrice(plan.price_usd, language)} · {t('membership.days', { count: plan.duration_days })} · {t('membership.vipBonus', { bonus: plan.bonus_multiplier })}
                  </span>
                </span>
                <button
                  type="button" className="btn-primary" disabled={insufficient || busyId === `plan-${plan.id}`}
                  onClick={() => buyPlan(plan)} style={{ backgroundColor: accent, color: 'var(--on-accent)' }}
                >
                  {busyId === `plan-${plan.id}` ? '…' : insufficient ? t('membership.insufficientWallet') : t('membership.buyPlan')}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="panel-title" style={{ color: fg, marginTop: '1.4rem' }}>{t('membership.rewardsTitle')}</h2>
      {rewards.length === 0 ? (
        <p style={{ color: muted }}>{t('credits.emptyRewards')}</p>
      ) : (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          {rewards.map((reward) => {
            const required = reward.min_tier || 'bronze';
            const locked = !hasVip && currentRank < (TIER_RANK[required] ?? 0);
            const affordable = creditsBalance >= Number(reward.credit_cost || 0);
            return (
              <li key={reward.id} className="panel" style={cardStyle}>
                <span className="discounts-row__badge" style={{ backgroundColor: 'var(--accent-soft)', color: accent }}>
                  {reward.kind === 'voucher' && reward.voucher ? voucherBadge(reward.voucher, t, language) : t('credits.freebieReward')}
                </span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <strong style={{ color: fg, display: 'block' }}>{reward.title}</strong>
                  <span style={{ color: muted, fontSize: '0.8rem' }}>
                    {t('credits.cost', { count: Number(reward.credit_cost).toLocaleString(language) })}
                    {required !== 'bronze' ? ` · ${locked ? t('membership.tierLocked', { tier: tierName(required) }) : t('membership.requiresTier', { tier: tierName(required) })}` : ''}
                  </span>
                </span>
                <button
                  type="button" className="btn-secondary" disabled={locked || !affordable || busyId === `reward-${reward.id}`}
                  onClick={() => redeemReward(reward)} style={{ borderColor: border, color: fg }}
                >
                  {busyId === `reward-${reward.id}` ? '…' : locked ? t('membership.tierLocked', { tier: tierName(required) }) : affordable ? t('credits.redeem') : t('credits.notEnough')}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="panel-title" style={{ color: fg, marginTop: '1.4rem' }}>{t('membership.history')}</h2>
      {history.length === 0 ? (
        <p style={{ color: muted }}>{t('membership.noHistory')}</p>
      ) : (
        <ul className="analytics-status">
          {history.map((row) => (
            <li key={row.id}>
              <span style={{ color: fg }}>
                {row.from_tier ? `${tierName(row.from_tier)} → ` : ''}{tierName(row.to_tier)}
                <span style={{ color: muted }}> · {String(row.created_at || '').slice(0, 10)} · {formatVnd(row.spent_vnd)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
