import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import PageShell from '../components/layout/PageShell';

const ORDERS = [
  { n: 'Wireless Headphones', d: 'Oct 24, 2025', id: '#ORD-001', statusKey: 'profile.delivered', p: '$189.99' },
  { n: 'USB-C Cable (3pk)', d: 'Nov 02, 2025', id: '#ORD-003', statusKey: 'profile.processing', p: '$47.50' },
  { n: 'Mechanical Keyboard', d: 'Nov 08, 2025', id: '#ORD-005', statusKey: 'profile.delivered', p: '$329.00' },
];

const WISHLIST = [
  { n: 'Gaming Mouse RGB', p: '$59.99' },
  { n: '4K Monitor 27"', p: '$349.00' },
  { n: 'Webcam 1080p', p: '$69.00' },
];

const ADDRESSES = [
  { labelKey: 'profile.home', line: '780 Spadina Ave', city: 'Toronto, ON M5V 3L9', extra: 'Apt 4B' },
  { labelKey: 'profile.office', line: '124 King St West', city: 'Toronto, ON M5H 1J6', extra: 'Suite 100' },
];

const PREFERENCES = [
  ['profile.emailNotifications', true],
  ['profile.orderReceipts', true],
  ['profile.promotionAlerts', true],
  ['profile.stockAlerts', false],
];

const CONNECTED = [
  { nameKey: 'profile.googleAccount', linked: true },
  { nameKey: 'profile.appleId', linked: false },
];

const NAV_ITEMS = [
  ['orders', 'profile.orders'],
  ['wishlist', 'profile.wishlist'],
  ['addresses', 'profile.addresses'],
  ['security', 'profile.security'],
  ['preferences', 'profile.preferences'],
  ['danger', 'profile.dangerZone'],
];

export default function ProfilePage() {
  const { theme } = useTheme();
  const { t, roleLabel } = useLanguage();
  const { user, logout, updatePassword } = useAuth();
  const navigate = useNavigate();
  const isDark = theme === 'dark';

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';
  const panelBg = isDark ? '#1e293b' : '#ffffff';
  const insetBg = isDark ? '#0f172a' : '#f8fafc';

  const [pwd, setPwd] = useState({ current: '', new: '', confirm: '', submitting: false });
  const [notice, setNotice] = useState({ msg: '', ok: true });

  const panel = (id, title, body, style = {}) => (
    <section
      id={id}
      style={{
        background: panelBg,
        border: `1px solid ${border}`,
        borderRadius: '0.75rem',
        padding: '1.5rem',
        ...style,
      }}
    >
      <h2
        style={{
          fontSize: '1rem',
          fontWeight: 700,
          letterSpacing: '0.06em',
          textTransform: 'uppercase',
          margin: '0 0 1.25rem',
          color: fg,
        }}
      >
        {title}
      </h2>
      {body}
    </section>
  );

  const handlePasswordChange = async () => {
    if (pwd.new !== pwd.confirm) {
      setNotice({ msg: t('profile.passwordsNoMatch'), ok: false });
      return;
    }
    if (pwd.new.length < 8 || !/[A-Za-z]/.test(pwd.new) || !/\d/.test(pwd.new)) {
      setNotice({ msg: t('profile.passwordRule'), ok: false });
      return;
    }

    setPwd(p => ({ ...p, submitting: true }));
    try {
      await updatePassword({
        currentPassword: pwd.current,
        newPassword: pwd.new,
        confirmPassword: pwd.confirm,
      });
      setNotice({ msg: t('profile.updated'), ok: true });
      setPwd({ current: '', new: '', confirm: '', submitting: false });
    } catch (e) {
      setNotice({ msg: e.message || t('profile.failed'), ok: false });
      setPwd(p => ({ ...p, submitting: false }));
    }
  };

  const inputStyle = {
    width: '100%',
    minWidth: 0,
    padding: '0.7rem 0.85rem',
    borderRadius: '0.4rem',
    border: `1px solid ${border}`,
    background: insetBg,
    color: fg,
    fontSize: '0.9rem',
    fontFamily: 'inherit',
  };

  const listRowStyle = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '0.75rem',
    flexWrap: 'wrap',
    padding: '0.75rem 0.85rem',
    borderRadius: '0.5rem',
    background: insetBg,
    border: `1px solid ${border}`,
  };

  const identity = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
        <div
          style={{
            width: '84px',
            height: '84px',
            borderRadius: '50%',
            background: '#6366f1',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 800,
            fontSize: '2.4rem',
            flexShrink: 0,
          }}
        >
          {(user?.first_name?.[0] || user?.username?.[0] || '?').toUpperCase()}
        </div>
        <div style={{ minWidth: 0 }}>
          <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.2rem', fontWeight: 700, color: fg, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {user?.username || t('common.customer')}
          </h3>
          <p style={{ margin: '0 0 0.5rem', color: muted, fontSize: '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {user?.email || t('profile.notSignedIn')}
          </p>
          <span
            style={{
              padding: '0.2rem 0.6rem',
              borderRadius: '9999px',
              background: isDark ? '#334155' : '#e2e8f0',
              color: isDark ? '#94a3b8' : '#475569',
              fontWeight: 600,
              fontSize: '0.75rem',
              textTransform: 'capitalize',
            }}
          >
            {roleLabel(user?.role || 'guest')}
          </span>
        </div>
      </div>

      <div className="profile-stats">
        {[
          [t('profile.statsOrders'), '4'],
          [t('profile.statsViewed'), '32'],
          [t('profile.statsWishlist'), '3'],
          [t('profile.statsActive'), user?.is_active ? t('common.yes') : t('common.no')],
        ].map(([label, value]) => (
          <div
            key={label}
            style={{
              padding: '0.7rem 0.75rem',
              borderRadius: '0.5rem',
              background: insetBg,
              border: `1px solid ${border}`,
            }}
          >
            <div style={{ fontSize: '0.68rem', fontWeight: 600, color: muted, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
              {label}
            </div>
            <div style={{ fontWeight: 700, fontSize: '1.1rem', color: fg }}>{value}</div>
          </div>
        ))}
      </div>
    </div>
  );

  const accountDetails = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
      {[
        [t('profile.username'), user?.username || '—'],
        [t('profile.email'), user?.email || '—'],
        [t('profile.role'), user?.role ? roleLabel(user.role) : '—'],
        [t('profile.memberSince'), user?.created_at ? new Date(user.created_at).toLocaleDateString() : '—'],
        [t('profile.lastLogin'), user?.last_login ? new Date(user.last_login).toLocaleString() : '—'],
      ].map(([label, value]) => (
        <div
          key={label}
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: '0.75rem',
            paddingBottom: '0.55rem',
            borderBottom: `1px solid ${border}`,
          }}
        >
          <span style={{ fontSize: '0.68rem', fontWeight: 600, color: muted, letterSpacing: '0.03em', textTransform: 'uppercase', flexShrink: 0 }}>
            {label}
          </span>
          <span style={{ fontSize: '0.85rem', fontWeight: 500, color: fg, textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {value}
          </span>
        </div>
      ))}
    </div>
  );

  const connected = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      {CONNECTED.map(item => (
        <div key={item.nameKey} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 500, color: fg }}>{t(item.nameKey)}</span>
          <span style={{ fontSize: '0.78rem', fontWeight: 600, color: item.linked ? (isDark ? '#6ee7b7' : '#15803d') : muted }}>
            {item.linked ? t('profile.linked') : t('profile.notLinked')}
          </span>
        </div>
      ))}
    </div>
  );

  const orders = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
      {ORDERS.map(order => (
        <div key={order.id} style={listRowStyle}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: '0.95rem', color: fg, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {order.n}
            </div>
            <div style={{ fontSize: '0.75rem', color: muted, marginTop: '0.15rem' }}>
              {order.d} · {order.id}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexShrink: 0 }}>
            <span
              style={{
                fontSize: '0.75rem',
                padding: '0.15rem 0.45rem',
                borderRadius: '9999px',
                background: order.statusKey === 'profile.delivered' ? (isDark ? '#064e3b' : '#dcfce7') : (isDark ? '#334155' : '#e2e8f0'),
                color: order.statusKey === 'profile.delivered' ? (isDark ? '#6ee7b7' : '#15803d') : (isDark ? '#94a3b8' : '#475569'),
                fontWeight: 600,
              }}
            >
              {t(order.statusKey)}
            </span>
            <span style={{ fontWeight: 700, fontSize: '0.85rem', color: '#0ea5e9' }}>{order.p}</span>
          </div>
        </div>
      ))}
    </div>
  );

  const wishlist = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
      {WISHLIST.map(item => (
        <div key={item.n} style={listRowStyle}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 500, fontSize: '0.9rem', color: fg, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {item.n}
            </div>
            <div style={{ fontSize: '0.8rem', color: muted }}>{item.p}</div>
          </div>
          <button
            disabled
            style={{
              padding: '0.35rem 0.7rem',
              borderRadius: '0.35rem',
              border: `1px solid ${border}`,
              fontSize: '0.75rem',
              opacity: 0.5,
              cursor: 'not-allowed',
              background: 'transparent',
              color: muted,
            }}
          >
            {t('common.remove')}
          </button>
        </div>
      ))}
    </div>
  );

  const addresses = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
      {ADDRESSES.map(address => (
        <div key={address.labelKey} style={listRowStyle}>
          <div style={{ minWidth: 0 }}>
            <span
              style={{
                display: 'inline-block',
                padding: '0.15rem 0.5rem',
                borderRadius: '9999px',
                background: isDark ? '#334155' : '#e2e8f0',
                color: isDark ? '#94a3b8' : '#475569',
                fontWeight: 600,
                fontSize: '0.72rem',
                textTransform: 'capitalize',
              }}
            >
              {t(address.labelKey)}
            </span>
            <div style={{ marginTop: '0.4rem', fontSize: '0.85rem', lineHeight: 1.45, color: fg }}>
              {address.line}
              <br />
              {address.city}
              <br />
              <strong style={{ fontSize: '0.75rem' }}>{address.extra}</strong>
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  const security = (
    <div>
      <div className="profile-form-grid">
        <input
          placeholder={t('profile.currentPassword')}
          type="password"
          value={pwd.current}
          onChange={e => setPwd(p => ({ ...p, current: e.target.value }))}
          style={inputStyle}
        />
        <input
          placeholder={t('profile.newPassword')}
          type="password"
          value={pwd.new}
          onChange={e => setPwd(p => ({ ...p, new: e.target.value }))}
          style={inputStyle}
        />
        <input
          placeholder={t('profile.confirmNewPassword')}
          type="password"
          value={pwd.confirm}
          onChange={e => setPwd(p => ({ ...p, confirm: e.target.value }))}
          style={inputStyle}
        />
        <button
          disabled={pwd.submitting}
          onClick={handlePasswordChange}
          style={{
            padding: '0.7rem 1.25rem',
            borderRadius: '0.4rem',
            border: 'none',
            background: '#6366f1',
            color: '#fff',
            fontWeight: 700,
            fontSize: '0.9rem',
            fontFamily: 'inherit',
            cursor: pwd.submitting ? 'not-allowed' : 'pointer',
            opacity: pwd.submitting ? 0.7 : 1,
          }}
        >
          {pwd.submitting ? t('common.saving') : t('common.save')}
        </button>
      </div>

      {notice.msg && (
        <div
          style={{
            marginTop: '0.75rem',
            padding: '0.6rem 0.75rem',
            borderRadius: '0.35rem',
            backgroundColor: notice.ok ? '#dcfce7' : '#fee2e2',
            color: notice.ok ? '#15803d' : '#b91c1c',
            fontSize: '0.85rem',
            fontWeight: 600,
          }}
        >
          {notice.msg}
        </div>
      )}

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.9rem' }}>
        <button disabled style={{ padding: '0.4rem 0.7rem', borderRadius: '9999px', border: `1px solid ${border}`, fontSize: '0.75rem', opacity: 0.6, cursor: 'not-allowed', background: 'transparent', color: muted }}>
          {t('profile.twoFactor')}
        </button>
        <button disabled style={{ padding: '0.4rem 0.7rem', borderRadius: '9999px', border: `1px solid ${border}`, fontSize: '0.75rem', opacity: 0.6, cursor: 'not-allowed', background: 'transparent', color: muted }}>
          {t('profile.googleLinked')}
        </button>
      </div>
    </div>
  );

  const preferences = (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {PREFERENCES.map(([labelKey, enabled]) => (
        <div
          key={labelKey}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            padding: '0.7rem 0',
            borderBottom: `1px solid ${border}`,
          }}
        >
          <span style={{ fontSize: '0.9rem', fontWeight: 500, color: fg }}>{t(labelKey)}</span>
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: muted, textTransform: 'capitalize' }}>
            {enabled ? t('common.on') : t('common.off')}
          </span>
        </div>
      ))}
    </div>
  );

  const danger = (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
      <p style={{ margin: 0, fontSize: '0.85rem', color: muted }}>
        {t('profile.signOutText')}
      </p>
      <button
        onClick={() => { logout(); navigate('/', { replace: true }); }}
        style={{
          padding: '0.65rem 1.5rem',
          borderRadius: '0.5rem',
          border: '1px solid #ef4444',
          background: 'transparent',
          color: '#ef4444',
          fontWeight: 700,
          cursor: 'pointer',
          fontSize: '0.9rem',
          fontFamily: 'inherit',
        }}
      >
        {t('common.logOut')}
      </button>
    </div>
  );

  return (
    <PageShell
      wide
      eyebrow={t('profile.eyebrow')}
      title={t('profile.title')}
      subtitle={t('profile.subtitle')}
    >
      <div className="profile-shell">
        <aside className="profile-rail">
          {panel('identity', t('profile.identity'), identity)}

          <nav
            className="profile-nav"
            aria-label={t('profile.navAria')}
            style={{
              background: panelBg,
              border: `1px solid ${border}`,
              borderRadius: '0.75rem',
              padding: '0.4rem',
            }}
          >
            {NAV_ITEMS.map(([id, labelKey]) => (
              <a
                key={id}
                href={`#${id}`}
                style={{
                  display: 'block',
                  padding: '0.55rem 0.75rem',
                  borderRadius: '0.4rem',
                  color: fg,
                  textDecoration: 'none',
                  fontSize: '0.85rem',
                  fontWeight: 500,
                  whiteSpace: 'nowrap',
                }}
              >
                {t(labelKey)}
              </a>
            ))}
          </nav>

          {panel('account', t('profile.accountDetails'), accountDetails)}
          {panel('connected', t('profile.connected'), connected)}
        </aside>

        <div className="profile-main">
          {panel('orders', t('profile.orders'), orders)}

          <div className="profile-split">
            {panel('wishlist', t('profile.wishlist'), wishlist)}
            {panel('addresses', t('profile.addresses'), addresses)}
          </div>

          {panel('security', t('profile.security'), security)}
          {panel('preferences', t('profile.preferences'), preferences)}
          {panel('danger', t('profile.dangerZone'), danger)}
        </div>
      </div>
    </PageShell>
  );
}
