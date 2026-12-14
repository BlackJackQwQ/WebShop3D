import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../cart/CartContext';
import { orderApi } from '../api/client';
import { formatPrice } from '../data/catalog';
import { orderTotal, shippingFeeFor, applyDeals, roundMoney } from '../orders/pricing';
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

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const surface = 'var(--surface)';
  const inset = 'var(--bg)';
  const accent = 'var(--accent)';

  const { rules } = useDeals();
  const discount = applyDeals(items, rules);
  const shipping = shippingFeeFor(subtotal);
  const total = roundMoney(orderTotal(subtotal) - discount);

  const setField = (key) => (event) => {
    const { value } = event.target;
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setNotice(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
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
        payment_method: 'cod',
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

        <section className="panel checkout-section" style={{ backgroundColor: surface, borderColor: border }}>
          <h2 className="panel-title" style={{ color: fg }}>{t('checkout.payment')}</h2>

          <label
            className="checkout-payment"
            style={{ borderColor: border, backgroundColor: inset, color: fg }}
          >
            <input type="radio" name="payment_method" value="cod" checked readOnly />
            <span>
              <strong>{t('checkout.cod')}</strong>
              <span className="checkout-payment__hint" style={{ color: muted }}>{t('checkout.codHint')}</span>
            </span>
          </label>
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
          disabled={submitting}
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
