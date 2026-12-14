import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import { useWishlist } from '../wishlist/WishlistContext';
import {
  authApi, orderApi, creditsApi, productApi, profileApi, emailApi,
} from '../api/client';
import { formatPrice, mapApiProduct } from '../data/catalog';
import PageShell from '../components/layout/PageShell';
import AuthField from '../components/auth/AuthField';
import AuthNotice from '../components/auth/AuthNotice';
import PasswordStrength from '../components/auth/PasswordStrength';
import { passwordRequirements } from '../auth/validation';
import { authErrorToKey, fieldErrorsToKeys } from '../auth/errors';

const NAV_ITEMS = [
  ['contact', 'profile.contact'],
  ['orders', 'profile.orders'],
  ['wishlist', 'profile.wishlist'],
  ['addresses', 'profile.addresses'],
  ['security', 'profile.security'],
  ['preferences', 'profile.preferences'],
  ['danger', 'profile.dangerZone'],
];

const EMPTY_ADDRESS = {
  label: 'Home', full_name: '', line1: '', line2: '', city: '', region: '', postal_code: '', country: 'Vietnam', is_default: false,
};

const DEFAULT_PREFS = {
  email_notifications: true, order_receipts: true, promotion_alerts: true, stock_alerts: false,
};

export default function ProfilePage() {
  const { theme } = useTheme();
  const { t, language, roleLabel } = useLanguage();
  const { user, logout, refresh, updatePassword } = useAuth();
  const { ids: wishlistIds, toggle: toggleWishlist } = useWishlist();
  const navigate = useNavigate();
  const isDark = theme === 'dark';

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const panelBg = 'var(--surface)';
  const insetBg = 'var(--bg)';
  const accent = 'var(--accent)';

  const [pwd, setPwd] = useState({ current: '', new: '', confirm: '', submitting: false });
  const [pwdErrors, setPwdErrors] = useState({});
  const [notice, setNotice] = useState(null);

  const [profileForm, setProfileForm] = useState({ username: '', nickname: '', first_name: '', last_name: '' });
  const [profileNotice, setProfileNotice] = useState(null);
  const [profileBusy, setProfileBusy] = useState(false);

  const [recentOrders, setRecentOrders] = useState([]);
  const [savedTotal, setSavedTotal] = useState(0);
  const [creditsBalance, setCreditsBalance] = useState(0);
  const [wishlistItems, setWishlistItems] = useState([]);

  const [emailForm, setEmailForm] = useState({ email: '', code: '', step: 'idle', busy: false, notice: null });
  const [phoneForm, setPhoneForm] = useState({ phone: '', code: '', step: 'idle', busy: false, notice: null });

  const [addressList, setAddressList] = useState([]);
  const [addressForm, setAddressForm] = useState(EMPTY_ADDRESS);
  const [addressNotice, setAddressNotice] = useState(null);

  const [prefs, setPrefs] = useState(DEFAULT_PREFS);

  const currentPwdRef = useRef(null);
  const newPwdRef = useRef(null);
  const confirmPwdRef = useRef(null);
  const hasPassword = user?.has_password === true;

  useEffect(() => {
    if (user) {
      setProfileForm({
        username: user.username || '',
        nickname: user.nickname || '',
        first_name: user.first_name || '',
        last_name: user.last_name || '',
      });
      setEmailForm((c) => ({ ...c, email: user.email || '' }));
      setPhoneForm((c) => ({ ...c, phone: user.phone || '' }));
    }
  }, [user]);

  const loadData = useCallback(async () => {
    if (!user) return;
    const [orderData, statsData, creditsData, addressData, prefData] = await Promise.all([
      orderApi.list({ limit: 5 }).catch(() => ({ items: [] })),
      orderApi.stats(6).catch(() => null),
      creditsApi.get().catch(() => null),
      profileApi.addresses().catch(() => ({ items: [] })),
      profileApi.preferences().catch(() => null),
    ]);
    setRecentOrders(Array.isArray(orderData?.items) ? orderData.items : []);
    setSavedTotal(Number(statsData?.stats?.totals?.saved || 0));
    setCreditsBalance(Number(creditsData?.credits?.balance || 0));
    setAddressList(Array.isArray(addressData?.items) ? addressData.items : []);
    if (prefData?.preferences) setPrefs(prefData.preferences);
  }, [user]);

  useEffect(() => { loadData(); }, [loadData]);

  const wishlistKey = wishlistIds.join(',');
  useEffect(() => {
    if (!wishlistKey) {
      setWishlistItems([]);
      return undefined;
    }
    let cancelled = false;
    Promise.all(wishlistIds.slice(0, 4).map(async (id) => {
      try {
        const data = await productApi.get(id);
        return data?.item ? mapApiProduct(data.item) : null;
      } catch {
        return null;
      }
    })).then((rows) => {
      if (!cancelled) setWishlistItems(rows.filter(Boolean));
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wishlistKey]);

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

  const inputStyle = {
    width: '100%', minWidth: 0, padding: '0.5rem 0.65rem', borderRadius: '0.45rem',
    border: `1px solid ${border}`, backgroundColor: insetBg, color: fg,
    fontSize: '0.9rem', fontFamily: 'inherit', boxSizing: 'border-box',
  };

  const setPwdField = (key) => (event) => {
    const value = event.target.value;
    setPwd(p => ({ ...p, [key]: value }));
    setPwdErrors(prev => ({
      ...prev,
      [key]: undefined,
      ...(key === 'new' ? { confirm: undefined } : {}),
    }));
    setNotice(null);
  };

  const focusFirstPasswordError = (keys) => {
    const passwordRefs = {
      current: currentPwdRef,
      new: newPwdRef,
      confirm: confirmPwdRef,
    };
    const first = keys.find(key => passwordRefs[key]?.current);
    passwordRefs[first]?.current?.focus();
  };

  const handlePasswordChange = async (event) => {
    event.preventDefault();
    const found = {};
    const requirements = passwordRequirements(pwd.new);

    if (hasPassword && !pwd.current) {
      found.current = 'validation.currentPasswordRequired';
    }
    if (!pwd.new) {
      found.new = 'validation.createPassword';
    } else if (!requirements.length) {
      found.new = 'validation.min8';
    } else if (!requirements.letterNumber) {
      found.new = 'validation.letterAndNumber';
    }
    if (!pwd.confirm) {
      found.confirm = 'validation.reenterPassword';
    } else if (pwd.confirm !== pwd.new) {
      found.confirm = 'validation.passwordsNoMatch';
    }

    setPwdErrors(found);

    if (Object.keys(found).length) {
      setNotice({ type: 'error', key: 'auth.pleaseFix' });
      focusFirstPasswordError(Object.keys(found));
      return;
    }

    setPwd(p => ({ ...p, submitting: true }));
    setNotice(null);

    try {
      await updatePassword({
        currentPassword: pwd.current,
        newPassword: pwd.new,
        confirmPassword: pwd.confirm,
      });
      setNotice({ type: 'success', key: 'profile.updated' });
      setPwd({ current: '', new: '', confirm: '', submitting: false });
      setPwdErrors({});
    } catch (err) {
      const fieldKeys = fieldErrorsToKeys(err.fields);
      const renamed = {};
      Object.entries(fieldKeys).forEach(([field, key]) => {
        renamed[field === 'current_password' ? 'current' : field === 'password' ? 'new' : field] = key;
      });
      setPwdErrors(renamed);
      if (Object.keys(renamed).length) focusFirstPasswordError(Object.keys(renamed));
      setNotice({ type: 'error', key: authErrorToKey(err, 'update') });
      setPwd(p => ({ ...p, submitting: false }));
    }
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileBusy(true);
    setProfileNotice(null);
    try {
      const newUsername = profileForm.username.trim();
      if (newUsername && newUsername !== user.username) {
        await authApi.updateUsername({ username: newUsername });
      }
      await profileApi.update({
        nickname: profileForm.nickname.trim(),
        first_name: profileForm.first_name.trim(),
        last_name: profileForm.last_name.trim(),
      });
      await refresh();
      setProfileNotice({ type: 'success', text: t('profile.profileSaved') });
    } catch (error) {
      setProfileNotice({ type: 'error', text: error.message || t('profile.profileSaved') });
    } finally {
      setProfileBusy(false);
    }
  };

  const requestEmailCode = async () => {
    setEmailForm((c) => ({ ...c, busy: true, notice: null }));
    try {
      const data = await emailApi.request(emailForm.email.trim());
      setEmailForm((c) => ({
        ...c, step: 'sent', busy: false,
        notice: {
          type: 'success',
          text: data?.dev_code
            ? `${t('profile.codeSentTo', { target: data.email })} ${t('email.devCode', { code: data.dev_code })}`
            : t('profile.codeSentTo', { target: data.email }),
        },
      }));
    } catch (error) {
      setEmailForm((c) => ({ ...c, busy: false, notice: { type: 'error', text: error.message } }));
    }
  };

  const confirmEmailCode = async () => {
    setEmailForm((c) => ({ ...c, busy: true, notice: null }));
    try {
      await emailApi.confirm(emailForm.code.trim());
      await refresh();
      setEmailForm((c) => ({ ...c, step: 'idle', code: '', busy: false, notice: { type: 'success', text: t('email.verified') } }));
    } catch (error) {
      setEmailForm((c) => ({ ...c, busy: false, notice: { type: 'error', text: error.message || t('email.invalidCode') } }));
    }
  };

  const requestPhoneCode = async () => {
    setPhoneForm((c) => ({ ...c, busy: true, notice: null }));
    try {
      const data = await profileApi.phoneRequest(phoneForm.phone.trim());
      setPhoneForm((c) => ({
        ...c, step: 'sent', busy: false,
        notice: {
          type: 'success',
          text: data?.dev_code
            ? `${t('profile.codeSentTo', { target: data.phone })} ${t('email.devCode', { code: data.dev_code })}`
            : t('profile.codeSentTo', { target: data.phone }),
        },
      }));
    } catch (error) {
      setPhoneForm((c) => ({ ...c, busy: false, notice: { type: 'error', text: error.message } }));
    }
  };

  const confirmPhoneCode = async () => {
    setPhoneForm((c) => ({ ...c, busy: true, notice: null }));
    try {
      await profileApi.phoneConfirm(phoneForm.code.trim());
      await refresh();
      setPhoneForm((c) => ({ ...c, step: 'idle', code: '', busy: false, notice: { type: 'success', text: t('profile.phoneVerified') } }));
    } catch (error) {
      setPhoneForm((c) => ({ ...c, busy: false, notice: { type: 'error', text: error.message || t('email.invalidCode') } }));
    }
  };

  const submitAddress = async (event) => {
    event.preventDefault();
    setAddressNotice(null);
    try {
      await profileApi.createAddress(addressForm);
      setAddressForm(EMPTY_ADDRESS);
      const data = await profileApi.addresses();
      setAddressList(Array.isArray(data?.items) ? data.items : []);
      setAddressNotice({ type: 'success', text: t('profile.profileSaved') });
    } catch (error) {
      setAddressNotice({ type: 'error', text: error.message });
    }
  };

  const setDefaultAddress = async (address) => {
    try {
      await profileApi.updateAddress(address.id, { ...address, is_default: true });
      const data = await profileApi.addresses();
      setAddressList(Array.isArray(data?.items) ? data.items : []);
    } catch (error) {
      setAddressNotice({ type: 'error', text: error.message });
    }
  };

  const removeAddress = async (id) => {
    try {
      await profileApi.deleteAddress(id);
      setAddressList((current) => current.filter((row) => row.id !== id));
    } catch (error) {
      setAddressNotice({ type: 'error', text: error.message });
    }
  };

  const togglePreference = async (key) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    try {
      const data = await profileApi.updatePreferences(next);
      if (data?.preferences) setPrefs(data.preferences);
    } catch {
      setPrefs(prefs);
    }
  };

  const displayName = user?.nickname
    || [user?.first_name, user?.last_name].filter(Boolean).join(' ')
    || user?.username || '';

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

  const smallBtnStyle = {
    padding: '0.35rem 0.7rem',
    borderRadius: '0.35rem',
    border: `1px solid ${border}`,
    fontSize: '0.75rem',
    background: 'transparent',
    color: fg,
    cursor: 'pointer',
    fontFamily: 'inherit',
  };

  const verifiedBadge = (verified) => (
    <span style={{
      display: 'inline-block', padding: '0.1rem 0.5rem', borderRadius: '9999px',
      fontSize: '0.7rem', fontWeight: 700,
      background: verified ? 'var(--success-soft, var(--accent-soft))' : 'var(--border)',
      color: verified ? 'var(--success)' : muted,
      marginLeft: '0.45rem', verticalAlign: 'middle',
    }}>
      {verified ? t('profile.verifiedBadge') : t('profile.unverifiedBadge')}
    </span>
  );

  const identity = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
        <div
          style={{
            width: '84px',
            height: '84px',
            borderRadius: '50%',
            background: 'var(--accent)',
            color: 'var(--on-accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontWeight: 800,
            fontSize: '2.4rem',
            flexShrink: 0,
          }}
        >
          {(displayName?.[0] || '?').toUpperCase()}
        </div>
        <div style={{ minWidth: 0 }}>
          <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.2rem', fontWeight: 700, color: fg, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {displayName || t('common.customer')}
          </h3>
          <p style={{ margin: '0 0 0.5rem', color: muted, fontSize: '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            @{user?.username || '—'} · {t('profile.userId')} #{user?.id ?? '—'}
          </p>
          <span
            style={{
              padding: '0.2rem 0.6rem',
              borderRadius: '9999px',
              background: 'var(--border)',
              color: 'var(--text-body)',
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
          [t('profile.statsOrders'), String(recentOrders.length)],
          [t('profile.statsWishlist'), String(wishlistIds.length)],
          [t('profile.totalSaved'), formatPrice(savedTotal, language)],
          [t('credits.title'), creditsBalance.toLocaleString(language)],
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
    <form onSubmit={saveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
      {profileNotice && <AuthNotice type={profileNotice.type}>{profileNotice.text}</AuthNotice>}
      <label>
        <span style={{ fontSize: '0.68rem', fontWeight: 600, color: muted, textTransform: 'uppercase', letterSpacing: '0.03em' }}>{t('profile.username')}</span>
        <input style={inputStyle} value={profileForm.username} onChange={(e) => setProfileForm((c) => ({ ...c, username: e.target.value }))} autoComplete="username" />
        <span style={{ fontSize: '0.72rem', color: muted }}>{t('profile.usernameHint')}</span>
      </label>
      <label>
        <span style={{ fontSize: '0.68rem', fontWeight: 600, color: muted, textTransform: 'uppercase', letterSpacing: '0.03em' }}>{t('profile.nickname')}</span>
        <input style={inputStyle} value={profileForm.nickname} onChange={(e) => setProfileForm((c) => ({ ...c, nickname: e.target.value }))} maxLength={30} placeholder={t('profile.nickname')} />
        <span style={{ fontSize: '0.72rem', color: muted }}>{t('profile.nicknameHint')}</span>
      </label>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
        <label>
          <span style={{ fontSize: '0.68rem', fontWeight: 600, color: muted, textTransform: 'uppercase', letterSpacing: '0.03em' }}>{t('auth.firstName')}</span>
          <input style={inputStyle} value={profileForm.first_name} onChange={(e) => setProfileForm((c) => ({ ...c, first_name: e.target.value }))} autoComplete="given-name" />
        </label>
        <label>
          <span style={{ fontSize: '0.68rem', fontWeight: 600, color: muted, textTransform: 'uppercase', letterSpacing: '0.03em' }}>{t('auth.lastName')}</span>
          <input style={inputStyle} value={profileForm.last_name} onChange={(e) => setProfileForm((c) => ({ ...c, last_name: e.target.value }))} autoComplete="family-name" />
        </label>
      </div>
      <button type="submit" className="btn-primary" disabled={profileBusy} style={{ backgroundColor: accent, color: 'var(--on-accent)' }}>
        {profileBusy ? t('profile.saving') : t('common.save')}
      </button>
      <div style={{ marginTop: '0.4rem' }}>
        {[
          [t('profile.userId'), user?.id ? `#${user.id}` : '—'],
          [t('profile.role'), user?.role ? roleLabel(user.role) : '—'],
          [t('profile.memberSince'), user?.created_at ? new Date(user.created_at).toLocaleDateString() : '—'],
          [t('profile.lastLogin'), user?.last_login ? new Date(user.last_login).toLocaleString() : '—'],
        ].map(([label, value]) => (
          <div
            key={label}
            style={{
              display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '0.75rem',
              paddingBottom: '0.55rem', borderBottom: `1px solid ${border}`,
            }}
          >
            <span style={{ fontSize: '0.68rem', fontWeight: 600, color: muted, letterSpacing: '0.03em', textTransform: 'uppercase', flexShrink: 0 }}>{label}</span>
            <span style={{ fontSize: '0.85rem', fontWeight: 500, color: fg, textAlign: 'right' }}>{value}</span>
          </div>
        ))}
      </div>
    </form>
  );

  const contact = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
      <div>
        <div style={{ fontSize: '0.9rem', color: fg }}>
          <strong>{t('profile.email')}</strong>
          {verifiedBadge(Boolean(user?.email_verified))}
        </div>
        <p style={{ margin: '0.2rem 0 0.5rem', fontSize: '0.88rem', color: muted }}>{user?.email || '—'}</p>
        {emailForm.notice && <AuthNotice type={emailForm.notice.type}>{emailForm.notice.text}</AuthNotice>}
        {emailForm.step !== 'sent' ? (
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <input style={{ ...inputStyle, flex: '1 1 200px' }} type="email" value={emailForm.email} onChange={(e) => setEmailForm((c) => ({ ...c, email: e.target.value }))} placeholder={t('profile.newEmail')} aria-label={t('profile.newEmail')} />
            <button type="button" className="btn-secondary" style={{ borderColor: border, color: fg }} disabled={emailForm.busy || !emailForm.email.trim()} onClick={requestEmailCode}>
              {t('profile.sendCode')}
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <input style={{ ...inputStyle, flex: '1 1 140px', fontFamily: 'var(--font-mono)' }} value={emailForm.code} onChange={(e) => setEmailForm((c) => ({ ...c, code: e.target.value }))} inputMode="numeric" maxLength={6} placeholder={t('email.codeLabel')} aria-label={t('email.codeLabel')} />
            <button type="button" className="btn-primary" style={{ backgroundColor: accent, color: 'var(--on-accent)' }} disabled={emailForm.busy || emailForm.code.trim().length !== 6} onClick={confirmEmailCode}>
              {t('profile.confirm')}
            </button>
          </div>
        )}
      </div>

      <div>
        <div style={{ fontSize: '0.9rem', color: fg }}>
          <strong>{t('profile.phone')}</strong>
          {verifiedBadge(Boolean(user?.phone_verified))}
        </div>
        <p style={{ margin: '0.2rem 0 0.5rem', fontSize: '0.88rem', color: muted }}>{user?.phone || '—'}</p>
        {phoneForm.notice && <AuthNotice type={phoneForm.notice.type}>{phoneForm.notice.text}</AuthNotice>}
        {phoneForm.step !== 'sent' ? (
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <input style={{ ...inputStyle, flex: '1 1 200px' }} type="tel" value={phoneForm.phone} onChange={(e) => setPhoneForm((c) => ({ ...c, phone: e.target.value }))} placeholder={t('profile.newPhone')} aria-label={t('profile.newPhone')} />
            <button type="button" className="btn-secondary" style={{ borderColor: border, color: fg }} disabled={phoneForm.busy || !phoneForm.phone.trim()} onClick={requestPhoneCode}>
              {t('profile.sendCode')}
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <input style={{ ...inputStyle, flex: '1 1 140px', fontFamily: 'var(--font-mono)' }} value={phoneForm.code} onChange={(e) => setPhoneForm((c) => ({ ...c, code: e.target.value }))} inputMode="numeric" maxLength={6} placeholder={t('email.codeLabel')} aria-label={t('email.codeLabel')} />
            <button type="button" className="btn-primary" style={{ backgroundColor: accent, color: 'var(--on-accent)' }} disabled={phoneForm.busy || phoneForm.code.trim().length !== 6} onClick={confirmPhoneCode}>
              {t('profile.confirm')}
            </button>
          </div>
        )}
        <p style={{ fontSize: '0.75rem', color: muted, margin: '0.45rem 0 0' }}>{t('profile.phoneHint')}</p>
      </div>
    </div>
  );

  const connected = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
        <span style={{ fontSize: '0.85rem', fontWeight: 500, color: fg }}>{t('profile.googleAccount')}</span>
        <span style={{ fontSize: '0.78rem', fontWeight: 600, color: user?.provider === 'google' ? 'var(--success)' : muted }}>
          {user?.provider === 'google' ? t('profile.linked') : t('profile.notLinked')}
        </span>
      </div>
      <p style={{ fontSize: '0.8rem', color: muted, margin: 0 }}>
        {user?.provider === 'google' ? t('profile.googleLinkedStatus') : t('profile.localAccountStatus')}
      </p>
    </div>
  );

  const orders = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
      {recentOrders.length === 0 ? (
        <p style={{ color: muted }}>{t('profile.noOrders')}</p>
      ) : recentOrders.map(order => (
        <Link key={order.id} to={`/order/${order.id}`} style={{ ...listRowStyle, textDecoration: 'none' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: '0.95rem', color: fg }}>{order.code}</div>
            <div style={{ fontSize: '0.75rem', color: muted }}>
              {String(order.created_at || '').slice(0, 10)} · {order.status} · {order.item_count || 0}
            </div>
          </div>
          <strong style={{ fontWeight: 700, fontSize: '0.85rem', color: accent }}>{formatPrice(order.total, language)}</strong>
        </Link>
      ))}
      <Link to="/history" style={{ color: accent, fontSize: '0.85rem' }}>{t('history.title')} →</Link>
    </div>
  );

  const wishlist = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
      {wishlistItems.length === 0 ? (
        <p style={{ color: muted }}>{t('profile.noWishlist')}</p>
      ) : wishlistItems.map(item => (
        <div key={item.id} style={listRowStyle}>
          <div style={{ minWidth: 0 }}>
            <Link to={`/product/${item.id}`} style={{ fontWeight: 600, fontSize: '0.9rem', color: fg, textDecoration: 'none' }}>{item.name}</Link>
            <div style={{ fontSize: '0.8rem', color: muted }}>{formatPrice(item.price, language)}</div>
          </div>
          <button type="button" style={smallBtnStyle} onClick={() => toggleWishlist(item.id)}>
            {t('common.remove')}
          </button>
        </div>
      ))}
    </div>
  );

  const addresses = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
      {addressNotice && <AuthNotice type={addressNotice.type}>{addressNotice.text}</AuthNotice>}
      {addressList.length === 0 ? (
        <p style={{ color: muted }}>{t('profile.addressesEmpty')}</p>
      ) : addressList.map(address => (
        <div key={address.id} style={listRowStyle}>
          <div style={{ minWidth: 0 }}>
            <span style={{
              display: 'inline-block', padding: '0.15rem 0.5rem', borderRadius: '9999px',
              background: 'var(--border)', color: 'var(--text-body)', fontWeight: 600,
              fontSize: '0.72rem', textTransform: 'capitalize',
            }}>
              {address.label}
            </span>
            {address.is_default && (
              <span style={{ marginLeft: '0.4rem', fontSize: '0.72rem', fontWeight: 700, color: 'var(--success)' }}>{t('profile.defaultBadge')}</span>
            )}
            <div style={{ marginTop: '0.4rem', fontSize: '0.85rem', lineHeight: 1.45, color: fg }}>
              {address.full_name && <>{address.full_name}<br /></>}
              {address.line1}
              {address.line2 ? <><br />{address.line2}</> : null}
              <br />{address.city}{address.region ? `, ${address.region}` : ''} {address.postal_code || ''}
              <br />{address.country}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '0.4rem', flexShrink: 0 }}>
            {!address.is_default && (
              <button type="button" style={smallBtnStyle} onClick={() => setDefaultAddress(address)}>{t('profile.setDefault')}</button>
            )}
            <button type="button" style={{ ...smallBtnStyle, color: 'var(--danger)' }} onClick={() => removeAddress(address.id)}>{t('profile.deleteAddress')}</button>
          </div>
        </div>
      ))}
      <form onSubmit={submitAddress} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.4rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
          <input style={inputStyle} value={addressForm.label} onChange={(e) => setAddressForm((c) => ({ ...c, label: e.target.value }))} placeholder={t('profile.label')} aria-label={t('profile.label')} />
          <input style={inputStyle} value={addressForm.full_name} onChange={(e) => setAddressForm((c) => ({ ...c, full_name: e.target.value }))} placeholder={t('profile.fullName')} aria-label={t('profile.fullName')} />
        </div>
        <input style={inputStyle} value={addressForm.line1} onChange={(e) => setAddressForm((c) => ({ ...c, line1: e.target.value }))} placeholder={t('profile.addressLine1')} aria-label={t('profile.addressLine1')} required />
        <input style={inputStyle} value={addressForm.line2} onChange={(e) => setAddressForm((c) => ({ ...c, line2: e.target.value }))} placeholder={t('profile.addressLine2')} aria-label={t('profile.addressLine2')} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
          <input style={inputStyle} value={addressForm.city} onChange={(e) => setAddressForm((c) => ({ ...c, city: e.target.value }))} placeholder={t('profile.city')} aria-label={t('profile.city')} required />
          <input style={inputStyle} value={addressForm.region} onChange={(e) => setAddressForm((c) => ({ ...c, region: e.target.value }))} placeholder={t('profile.region')} aria-label={t('profile.region')} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
          <input style={inputStyle} value={addressForm.postal_code} onChange={(e) => setAddressForm((c) => ({ ...c, postal_code: e.target.value }))} placeholder={t('profile.postalCode')} aria-label={t('profile.postalCode')} />
          <input style={inputStyle} value={addressForm.country} onChange={(e) => setAddressForm((c) => ({ ...c, country: e.target.value }))} placeholder={t('profile.country')} aria-label={t('profile.country')} required />
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: fg }}>
          <input type="checkbox" checked={addressForm.is_default} onChange={(e) => setAddressForm((c) => ({ ...c, is_default: e.target.checked }))} />
          {t('profile.isDefault')}
        </label>
        <button type="submit" className="btn-secondary" style={{ borderColor: border, color: fg, alignSelf: 'flex-start' }}>
          {t('profile.addAddress')}
        </button>
      </form>
    </div>
  );

  const security = (
    <div>
      {notice && <AuthNotice type={notice.type}>{t(notice.key, notice.vars)}</AuthNotice>}

      <form className="profile-password-form" onSubmit={handlePasswordChange} noValidate aria-busy={pwd.submitting}>
        {hasPassword && (
          <AuthField
            id="profile-current-password"
            label={t('profile.currentPassword')}
            type="password"
            value={pwd.current}
            onChange={setPwdField('current')}
            autoComplete="current-password"
            error={pwdErrors.current ? t(pwdErrors.current) : undefined}
            disabled={pwd.submitting}
            inputRef={currentPwdRef}
          />
        )}

        <AuthField
          id="profile-new-password"
          label={t('profile.newPassword')}
          type="password"
          value={pwd.new}
          onChange={setPwdField('new')}
          autoComplete="new-password"
          error={pwdErrors.new ? t(pwdErrors.new) : undefined}
          disabled={pwd.submitting}
          inputRef={newPwdRef}
        />
        <PasswordStrength password={pwd.new} />

        <AuthField
          id="profile-confirm-password"
          label={t('profile.confirmNewPassword')}
          type="password"
          value={pwd.confirm}
          onChange={setPwdField('confirm')}
          autoComplete="new-password"
          error={pwdErrors.confirm ? t(pwdErrors.confirm) : undefined}
          disabled={pwd.submitting}
          inputRef={confirmPwdRef}
        />

        <button
          type="submit"
          className="auth-submit btn-primary"
          disabled={pwd.submitting}
          style={{ width: '100%' }}
        >
          {pwd.submitting ? t('common.saving') : t('common.save')}
        </button>
      </form>
    </div>
  );

  const preferences = (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {[
        ['email_notifications', 'profile.emailNotifications'],
        ['order_receipts', 'profile.orderReceipts'],
        ['promotion_alerts', 'profile.promotionAlerts'],
        ['stock_alerts', 'profile.stockAlerts'],
      ].map(([key, labelKey]) => (
        <label
          key={key}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem',
            padding: '0.7rem 0', borderBottom: `1px solid ${border}`, cursor: 'pointer',
          }}
        >
          <span style={{ fontSize: '0.9rem', fontWeight: 500, color: fg }}>{t(labelKey)}</span>
          <input type="checkbox" checked={Boolean(prefs[key])} onChange={() => togglePreference(key)} />
        </label>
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
          border: '1px solid var(--danger)',
          background: 'transparent',
          color: 'var(--danger)',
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
          {panel('contact', t('profile.contact'), contact)}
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
