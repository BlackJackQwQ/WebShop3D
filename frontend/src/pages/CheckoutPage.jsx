import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../cart/CartContext';
import { orderApi, voucherApi, walletApi, creditsApi, emailApi, membershipApi } from '../api/client';
import { formatPrice } from '../data/catalog';
import { priceBreakdown, earnCreditsFor } from '../orders/pricing';
import VoucherPicker from '../components/cart/VoucherPicker';
import useDeals from '../hooks/useDeals';
import useDocumentTitle from '../hooks/useDocumentTitle';
import PageShell from '../components/layout/PageShell';
import AuthField from '../components/auth/AuthField';
import AuthNotice from '../components/auth/AuthNotice';

function validate(form) {
  const errors = {};

  for (const key of ['full_name', 'email', 'phone', 'address_line1', 'city', 'country']) {
    if (!String(form[key] || '').trim()) errors[key] = 'checkout.required';
  }

  if (!errors.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = 'checkout.invalidEmail';
  }

  if (!errors.phone && form.phone.replace(/\D/g, '').length < 7) {
    errors.phone = 'checkout.invalidPhone';
  }

  return errors;
}

export default function CheckoutPage() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const { user, ready } = useAuth();
  const { items } = useCart();
  const isDark = theme === 'dark';

  useDocumentTitle(t('checkout.title'));

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const surface = 'var(--surface)';
  const accent = 'var(--accent)';

  const shell = (children) => (
    <PageShell
      wide
      eyebrow={t('checkout.eyebrow')}
      title={t('checkout.title')}
      subtitle={t('checkout.subtitle')}
    >
      {children}
    </PageShell>
  );

  if (!ready) {
    return shell(
      <div className="cart-empty panel" style={{ backgroundColor: surface, borderColor: border, color: muted }}>
        <p>{t('workspace.checking')}</p>
      </div>
    );
  }

  if (!user) {
    return shell(
      <div className="cart-empty panel" style={{ backgroundColor: surface, borderColor: border, color: muted }}>
        <p className="cart-empty__title" style={{ color: fg }}>{t('checkout.signInTitle')}</p>
        <p>{t('checkout.signInText')}</p>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <Link to="/login" state={{ from: '/checkout' }} className="btn-primary" style={{ backgroundColor: accent, color: 'var(--on-accent)' }}>
            {t('checkout.signIn')}
          </Link>
          <Link to="/signup" state={{ from: '/checkout' }} className="btn-secondary" style={{ borderColor: border, color: fg }}>
            {t('checkout.signUp')}
          </Link>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return shell(
      <div className="cart-empty panel" style={{ backgroundColor: surface, borderColor: border, color: muted }}>
        <p className="cart-empty__title" style={{ color: fg }}>{t('checkout.emptyTitle')}</p>
        <p>{t('checkout.emptyText')}</p>
        <Link to="/catalog" className="btn-primary" style={{ backgroundColor: accent, color: 'var(--on-accent)' }}>
          {t('checkout.browse')}
        </Link>
      </div>
    );
  }

  return shell(<CheckoutForm user={user} />);
}

function CheckoutForm({ user }) {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { refresh: refreshUser } = useAuth();
  const { items, subtotal, clear } = useCart();
  const navigate = useNavigate();
  const isDark = theme === 'dark';

  const [form, setForm] = useState({
    full_name: [user.first_name, user.last_name].filter(Boolean).join(' '),
    email: user.email || '',
    phone: '',
    address_line1: '',
    address_line2: '',
    city: '',
    region: '',
    postal_code: '',
    country: 'Vietnam',
    notes: '',
  });
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [emailInput, setEmailInput] = useState(user.email || '');
  const [codeInput, setCodeInput] = useState('');
  const [emailStep, setEmailStep] = useState('idle');
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailNotice, setEmailNotice] = useState(null);
  const [earnMultiplier, setEarnMultiplier] = useState(1);
  const [freebies, setFreebies] = useState([]);
  const [freebieId, setFreebieId] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [walletBalance, setWalletBalance] = useState(null);
  const [discountClaim, setDiscountClaim] = useState(null);
  const [shippingClaim, setShippingClaim] = useState(null);
  const [previewState, setPreviewState] = useState({ key: '', data: null });

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const surface = 'var(--surface)';
  const inset = 'var(--bg)';
  const accent = 'var(--accent)';

  const { rules } = useDeals();
  const local = priceBreakdown(items, rules, {
    discountVoucher: discountClaim?.voucher || null,
    shippingVoucher: shippingClaim?.voucher || null,
  });
  const itemsKey = items.map(item => `${item.id}x${item.quantity}`).join(',');
  const previewKey = `${itemsKey}|${discountClaim?.id || ''}|${shippingClaim?.id || ''}`;
  const preview = previewState.key === previewKey ? previewState.data : null;

  useEffect(() => {
    membershipApi.me()
      .then((data) => setEarnMultiplier(Number(data?.membership?.effective_multiplier || 1)))
      .catch(() => setEarnMultiplier(1));
  }, []);

  useEffect(() => {
    creditsApi.get()
      .then((data) => {
        const list = Array.isArray(data?.redemptions) ? data.redemptions : [];
        setFreebies(list.filter((r) => r.kind === 'freebie' && r.status === 'unused'));
      })
      .catch(() => setFreebies([]));
  }, []);

  useEffect(() => {
    walletApi.get()
      .then((data) => setWalletBalance(Number(data?.wallet?.balance || 0)))
      .catch(() => setWalletBalance(0));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await voucherApi.preview({
          items: items.map(item => ({ product_id: item.id, quantity: item.quantity })),
          discount_claim_id: discountClaim?.id || undefined,
          shipping_claim_id: shippingClaim?.id || undefined,
        });
        if (!cancelled) setPreviewState({ key: previewKey, data });
      } catch {
        if (!cancelled) setPreviewState({ key: previewKey, data: null });
      }
    }, 250);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [items, itemsKey, discountClaim, shippingClaim, previewKey]);

  const discount = preview ? Number(preview.auto_discount || 0) : local.autoDiscount;
  const voucherDiscount = preview ? Number(preview.voucher_discount || 0) : local.voucherDiscount;
  const shipping = preview ? Number(preview.shipping || 0) : local.shipping;
  const shippingDiscount = preview ? Number(preview.shipping_discount || 0) : local.shippingDiscount;
  const total = preview ? Number(preview.total || 0) : local.total;
  const voucherErrors = preview?.voucher_errors || {};

  const setField = (key) => (event) => {
    const { value } = event.target;
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setNotice(null);
  };

  const emailVerified = Boolean(user.email_verified);

  const requestEmailCode = async () => {
    setEmailBusy(true);
    setEmailNotice(null);
    try {
      const data = await emailApi.request(emailInput.trim());
      setEmailStep('sent');
      setEmailNotice({
        type: 'success',
        text: data?.dev_code
          ? `${t('email.codeSent')} ${t('email.devCode', { code: data.dev_code })}`
          : t('email.codeSent'),
      });
    } catch (error) {
      setEmailNotice({ type: 'error', text: error.message || t('email.invalidCode') });
    } finally {
      setEmailBusy(false);
    }
  };

  const confirmEmailCode = async () => {
    setEmailBusy(true);
    setEmailNotice(null);
    try {
      await emailApi.confirm(codeInput.trim());
      await refreshUser();
      setEmailNotice({ type: 'success', text: t('email.verified') });
    } catch (error) {
      setEmailNotice({ type: 'error', text: error.message || t('email.invalidCode') });
    } finally {
      setEmailBusy(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!emailVerified) {
      setNotice(t('email.blocked'));
      return;
    }
    const found = validate(form);
    setErrors(found);

    if (Object.keys(found).length) {
      setNotice(t('checkout.fixFields'));
      return;
    }

    setSubmitting(true);
    setNotice(null);

    try {
      const data = await orderApi.create({
        items: items.map((item) => ({ product_id: item.id, quantity: item.quantity })),
        discount_claim_id: discountClaim?.id || undefined,
        shipping_claim_id: shippingClaim?.id || undefined,
        freebie_redemption_id: freebieId || undefined,
        payment_method: paymentMethod,
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address_line1: form.address_line1.trim(),
        address_line2: form.address_line2.trim(),
        city: form.city.trim(),
        region: form.region.trim(),
        postal_code: form.postal_code.trim(),
        country: form.country.trim(),
        notes: form.notes.trim(),
      });

      clear();
      navigate(`/order/${data.order.id}`, { replace: true, state: { placed: true } });
    } catch (error) {
      setSubmitting(false);
      if (error.fields) {
        const mapped = {};
        for (const [key, message] of Object.entries(error.fields)) {
          mapped[key] = message;
        }
        setErrors(mapped);
      }
      setNotice(error.message || t('checkout.failed'));
    }
  };

  const field = (key, label, options = {}) => (
    <AuthField
      id={`checkout-${key}`}
      label={label}
      value={form[key]}
      onChange={setField(key)}
      error={errors[key] ? t(errors[key]) : undefined}
      disabled={submitting}
      {...options}
    />
  );

  return (
    <form className="checkout-page" onSubmit={handleSubmit} noValidate>
      <ol className="checkout-steps" aria-label={t('checkout.title')}>
        {[t('checkout.contact'), t('checkout.shipping'), t('checkout.payment')].map((label, index) => (
          <li
            key={label}
            className={`checkout-steps__item${index === 0 ? ' is-current' : ''}`}
            aria-current={index === 0 ? 'step' : undefined}
          >
            <span className="checkout-steps__index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <span style={{ color: index === 0 ? fg : muted }}>{label}</span>
          </li>
        ))}
      </ol>

      <div className="checkout-main">
        <section className="panel checkout-section" style={{ backgroundColor: surface, borderColor: border }}>
          <h2 className="panel-title" style={{ color: fg }}>{t('checkout.contact')}</h2>
          {notice && <AuthNotice type="error">{notice}</AuthNotice>}

          <div className="checkout-grid">
            <div className="checkout-full">
              {field('full_name', t('checkout.fullName'), {
                autoComplete: 'name',
                maxLength: 100,
              })}
            </div>
            {field('email', t('checkout.email'), {
              type: 'email',
              inputMode: 'email',
              autoComplete: 'email',
              autoCapitalize: 'none',
              spellCheck: false,
              maxLength: 100,
            })}
            {field('phone', t('checkout.phone'), {
              type: 'tel',
              inputMode: 'tel',
              autoComplete: 'tel',
              maxLength: 30,
            })}
          </div>
        </section>

        <section className="panel checkout-section" style={{ backgroundColor: surface, borderColor: border }}>
          <h2 className="panel-title" style={{ color: fg }}>{t('checkout.shipping')}</h2>

          <div className="checkout-grid">
            <div className="checkout-full">
              {field('address_line1', t('checkout.addressLine1'), {
                autoComplete: 'address-line1',
                maxLength: 255,
              })}
            </div>
            <div className="checkout-full">
              {field('address_line2', t('checkout.addressLine2'), {
                autoComplete: 'address-line2',
                maxLength: 255,
              })}
            </div>
            {field('city', t('checkout.city'), {
              autoComplete: 'address-level2',
              maxLength: 100,
            })}
            {field('region', t('checkout.region'), {
              autoComplete: 'address-level1',
              maxLength: 100,
            })}
            {field('postal_code', t('checkout.postalCode'), {
              autoComplete: 'postal-code',
              maxLength: 20,
            })}
            {field('country', t('checkout.country'), {
              autoComplete: 'country-name',
              maxLength: 100,
            })}
          </div>
        </section>

        {!emailVerified && (
          <section className="panel checkout-section" style={{ backgroundColor: surface, borderColor: border }}>
            <h2 className="panel-title" style={{ color: fg }}>{t('email.title')}</h2>
            <p style={{ color: muted, fontSize: '0.88rem', marginTop: 0 }}>{t('email.desc')}</p>
            <p style={{ color: 'var(--danger)', fontSize: '0.88rem' }}>{t('email.blocked')}</p>
            {emailNotice && <AuthNotice type={emailNotice.type}>{emailNotice.text}</AuthNotice>}
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.6rem' }}>
              <input
                type="email" value={emailInput} onChange={(e) => setEmailInput(e.target.value)}
                aria-label={t('checkout.email')} placeholder="you@gmail.com"
                disabled={emailBusy || emailStep === 'sent'}
                style={{ flex: '1 1 220px', minWidth: 0, padding: '0.55rem 0.7rem', borderRadius: '0.45rem', border: `1px solid ${border}`, backgroundColor: inset, color: fg, fontFamily: 'inherit' }}
              />
              {emailStep !== 'sent' && (
                <button type="button" className="btn-secondary" onClick={requestEmailCode} disabled={emailBusy || !emailInput.trim()} style={{ borderColor: border, color: fg }}>
                  {t('email.sendCode')}
                </button>
              )}
            </div>
            {emailStep === 'sent' && (
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.6rem' }}>
                <input
                  value={codeInput} onChange={(e) => setCodeInput(e.target.value)} inputMode="numeric"
                  aria-label={t('email.codeLabel')} placeholder={t('email.codeLabel')} maxLength={6}
                  disabled={emailBusy}
                  style={{ flex: '1 1 160px', minWidth: 0, padding: '0.55rem 0.7rem', borderRadius: '0.45rem', border: `1px solid ${border}`, backgroundColor: inset, color: fg, fontFamily: 'var(--font-mono)' }}
                />
                <button type="button" className="btn-primary" onClick={confirmEmailCode} disabled={emailBusy || codeInput.trim().length !== 6} style={{ backgroundColor: accent, color: 'var(--on-accent)' }}>
                  {t('email.verify')}
                </button>
              </div>
            )}
          </section>
        )}

        <section className="panel checkout-section" style={{ backgroundColor: surface, borderColor: border }}>
          <h2 className="panel-title" style={{ color: fg }}>{t('vouchers.title')}</h2>
          <VoucherPicker
            discountClaim={discountClaim}
            shippingClaim={shippingClaim}
            onSelectDiscount={setDiscountClaim}
            onSelectShipping={setShippingClaim}
          />
          {Object.values(voucherErrors).map((code) => (
            <p key={code} role="alert" style={{ color: 'var(--danger)', fontSize: '0.85rem', margin: '0.5rem 0 0' }}>
              {t(`vouchers.errors.${code}`)}
            </p>
          ))}
          {freebies.length > 0 && (
            <div style={{ marginTop: '0.9rem' }}>
              <p style={{ color: muted, fontSize: '0.8rem', fontWeight: 600, margin: '0 0 0.45rem' }}>{t('credits.freebieReward')}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {freebies.map((freebie) => {
                  const selected = freebieId === freebie.id;
                  return (
                    <button
                      key={freebie.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setFreebieId(selected ? null : freebie.id)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '0.6rem', textAlign: 'left', width: '100%',
                        padding: '0.55rem 0.7rem', borderRadius: '0.45rem', cursor: 'pointer',
                        border: `1px solid ${selected ? 'var(--accent)' : border}`,
                        backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg)',
                        color: fg,
                      }}
                    >
                      <strong style={{ fontSize: '0.88rem' }}>{freebie.product?.name || freebie.title}</strong>
                      <span style={{ marginLeft: 'auto', color: muted, fontSize: '0.8rem' }}>
                        {selected ? t('vouchers.remove') : t('credits.unusedFreebie')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <section className="panel checkout-section" style={{ backgroundColor: surface, borderColor: border }}>
          <h2 className="panel-title" style={{ color: fg }}>{t('checkout.payment')}</h2>

          <label
            className="checkout-payment"
            style={{ borderColor: paymentMethod === 'cod' ? 'var(--accent)' : border, backgroundColor: inset, color: fg }}
          >
            <input
              type="radio" name="payment_method" value="cod"
              checked={paymentMethod === 'cod'}
              onChange={() => setPaymentMethod('cod')}
              disabled={submitting}
            />
            <span>
              <strong>{t('checkout.cod')}</strong>
              <span className="checkout-payment__hint" style={{ color: muted }}>{t('checkout.codHint')}</span>
            </span>
          </label>
          <label
            className="checkout-payment"
            style={{ borderColor: paymentMethod === 'wallet' ? 'var(--accent)' : border, backgroundColor: inset, color: fg, marginTop: '0.55rem' }}
          >
            <input
              type="radio" name="payment_method" value="wallet"
              checked={paymentMethod === 'wallet'}
              onChange={() => setPaymentMethod('wallet')}
              disabled={submitting || (walletBalance !== null && walletBalance < total)}
            />
            <span>
              <strong>{t('wallet.payWithWallet')}</strong>
              <span className="checkout-payment__hint" style={{ color: muted }}>
                {walletBalance === null
                  ? t('common.loading')
                  : walletBalance < total
                    ? `${t('wallet.insufficientBalance')} (${formatPrice(walletBalance, language)})`
                    : `${t('wallet.balance')}: ${formatPrice(walletBalance, language)}`}
              </span>
            </span>
          </label>
          {walletBalance !== null && walletBalance < total && (
            <p className="cart-note" style={{ color: muted }}>
              <Link to="/wallet" style={{ color: 'var(--accent)' }}>{t('wallet.topup')}</Link>
            </p>
          )}
        </section>

        <section className="panel checkout-section" style={{ backgroundColor: surface, borderColor: border }}>
          <label htmlFor="checkout-notes" style={{ color: fg, fontSize: '0.85rem', fontWeight: 600 }}>
            {t('checkout.notes')}
          </label>
          <textarea
            id="checkout-notes"
            value={form.notes}
            onChange={setField('notes')}
            placeholder={t('checkout.notesPlaceholder')}
            maxLength={1000}
            rows={3}
            disabled={submitting}
            style={{
              width: '100%',
              padding: '0.7rem 1rem',
              borderRadius: '0.5rem',
              border: `1px solid ${border}`,
              backgroundColor: inset,
              color: fg,
              fontSize: '0.95rem',
              fontFamily: 'inherit',
              resize: 'vertical',
            }}
          />
        </section>
      </div>

      <aside className="cart-summary panel checkout-summary" style={{ backgroundColor: surface, borderColor: border }}>
        <h2 className="panel-title" style={{ color: fg }}>{t('checkout.summary')}</h2>

        <div className="checkout-items">
          {items.map((item) => (
            <div key={item.id} className="checkout-item">
              <span className="checkout-item__name">
                <strong style={{ color: fg }}>{item.name}</strong>
                <span className="checkout-item__meta" style={{ color: muted }}>
                  {formatPrice(item.price, language)} × {item.quantity}
                </span>
              </span>
              <strong style={{ color: fg }}>{formatPrice(item.price * item.quantity, language)}</strong>
            </div>
          ))}
        </div>

        <div className="cart-summary-row">
          <span style={{ color: muted }}>{t('checkout.subtotal')}</span>
          <strong style={{ color: fg }}>{formatPrice(subtotal, language)}</strong>
        </div>
        {discount > 0 && (
          <div className="cart-summary-row cart-summary-row--discount">
            <span style={{ color: 'var(--success)' }}>{t('discount.applied')}</span>
            <strong style={{ color: 'var(--success)' }}>−{formatPrice(discount, language)}</strong>
          </div>
        )}
        {voucherDiscount > 0 && (
          <div className="cart-summary-row cart-summary-row--discount">
            <span style={{ color: 'var(--success)' }}>{t('vouchers.appliedDiscount')}</span>
            <strong style={{ color: 'var(--success)' }}>−{formatPrice(voucherDiscount, language)}</strong>
          </div>
        )}
        {shippingDiscount > 0 && (
          <div className="cart-summary-row cart-summary-row--discount">
            <span style={{ color: 'var(--success)' }}>{t('vouchers.appliedShipping')}</span>
            <strong style={{ color: 'var(--success)' }}>−{formatPrice(shippingDiscount, language)}</strong>
          </div>
        )}
        {earnCreditsFor(subtotal - discount - voucherDiscount, earnMultiplier) > 0 && (
          <p className="cart-note" style={{ color: 'var(--success)' }}>
            {t('credits.youEarn', { count: earnCreditsFor(subtotal - discount - voucherDiscount, earnMultiplier) })}
          </p>
        )}
        <div className="cart-summary-row">
          <span style={{ color: muted }}>{t('checkout.shippingFee')}</span>
          <strong style={{ color: fg }}>
            {shipping === 0 ? t('cart.free') : formatPrice(shipping, language)}
          </strong>
        </div>
        {shipping > 0 && (
          <p className="cart-note" style={{ color: muted }}>{t('checkout.freeShippingOver')}</p>
        )}
        <div className="cart-summary-row cart-summary-row--total" style={{ borderColor: border }}>
          <span style={{ color: fg }}>{t('checkout.total')}</span>
          <strong style={{ color: fg }}>{formatPrice(total, language)}</strong>
        </div>

        <button
          type="submit"
          className="btn-primary"
          disabled={submitting || !emailVerified}
          style={{ backgroundColor: accent, color: 'var(--on-accent)' }}
        >
          {submitting ? t('checkout.placing') : t('checkout.placeOrder')}
        </button>
        <p className="cart-note" style={{ color: muted }}>{t('checkout.secure')}</p>
        <Link to="/cart" className="btn-secondary" style={{ borderColor: border, color: fg }}>
          {t('checkout.backToCart')}
        </Link>
      </aside>
    </form>
  );
}
