import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import { orderApi } from '../api/client';
import { formatPrice } from '../data/catalog';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { useLiveEvents } from '../hooks/liveEvents';
import PageShell from '../components/layout/PageShell';
import AuthNotice from '../components/auth/AuthNotice';

const STATUS_KEYS = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];

function statusTone(status, isDark) {
  switch (status) {
    case 'delivered':
      return { color: 'var(--success)', background: 'rgba(34, 197, 94, 0.14)' };
    case 'shipped':
      return { color: 'var(--link)', background: 'rgba(59, 130, 246, 0.14)' };
    case 'cancelled':
      return { color: 'var(--danger)', background: 'rgba(239, 68, 68, 0.14)' };
    case 'processing':
    case 'confirmed':
      return { color: 'var(--warning)', background: 'rgba(245, 158, 11, 0.14)' };
    case 'pending':
    default:
      return { color: 'var(--text-body)', background: 'rgba(148, 163, 184, 0.18)' };
  }
}

function formatDate(value, language) {
  if (!value) return '';
  const date = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(language === 'vi' ? 'vi-VN' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export default function OrderPage() {
  const { id } = useParams();
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { user, ready } = useAuth();
  const location = useLocation();
  const isDark = theme === 'dark';

  const [state, setState] = useState({ order: null, loading: true, status: 0, message: '' });

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const surface = 'var(--surface)';
  const inset = 'var(--bg)';
  const accent = 'var(--accent)';

  const placed = Boolean(location.state?.placed);

  useDocumentTitle(
    state.order ? `${t('order.title')} ${state.order.code}` : t('order.title')
  );

  const load = useCallback(() => {
    const orderId = Number(id);
    if (!Number.isFinite(orderId) || orderId <= 0) {
      setState({ order: null, loading: false, status: 404, message: '' });
      return;
    }

    setState((current) => ({ ...current, loading: true, status: 0, message: '' }));

    orderApi
      .get(orderId)
      .then((data) => {
        if (data?.order) {
          setState({ order: data.order, loading: false, status: 200, message: '' });
        } else {
          setState({ order: null, loading: false, status: 404, message: '' });
        }
      })
      .catch((error) => {
        setState({
          order: null,
          loading: false,
          status: error.status || 0,
          message: error.message || '',
        });
      });
  }, [id]);

  useEffect(() => {
    if (!ready) return undefined;
    if (!user) {
      setState({ order: null, loading: false, status: 401, message: '' });
      return undefined;
    }
    load();
    return undefined;
  }, [ready, user, load]);

  const handleLiveEvent = useCallback((event) => {
    if (event.type === 'order.status' && Number(event.orderId) === Number(id)) {
      load();
    }
  }, [id, load]);

  useLiveEvents(handleLiveEvent);

  const shell = (children) => (
    <PageShell
      wide
      eyebrow={t('order.eyebrow')}
      title={t('order.title')}
      subtitle={state.order ? t('order.subtitle', { code: state.order.code }) : t('order.subtitleFallback')}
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
        <p className="cart-empty__title" style={{ color: fg }}>{t('order.signInTitle')}</p>
        <p>{t('order.signInText')}</p>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <Link
            to="/login"
            state={{ from: location.pathname }}
            className="btn-primary"
            style={{ backgroundColor: accent, color: 'var(--on-accent)' }}
          >
            {t('checkout.signIn')}
          </Link>
          <Link to="/catalog" className="btn-secondary" style={{ borderColor: border, color: fg }}>
            {t('order.continue')}
          </Link>
        </div>
      </div>
    );
  }

  if (state.loading) {
    return shell(
      <div className="cart-empty panel" style={{ backgroundColor: surface, borderColor: border, color: muted }}>
        <p>{t('order.loading')}</p>
      </div>
    );
  }

  if (!state.order) {
    const notFound = state.status === 404;
    return shell(
      <div className="cart-empty panel" style={{ backgroundColor: surface, borderColor: border, color: muted }}>
        <p className="cart-empty__title" style={{ color: fg }}>
          {notFound ? t('order.notFoundTitle') : t('order.errorTitle')}
        </p>
        <p>{notFound ? t('order.notFoundText') : state.message || t('order.errorText')}</p>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          {!notFound && (
            <button
              type="button"
              className="btn-secondary"
              onClick={load}
              style={{ borderColor: border, color: fg }}
            >
              {t('common.retry')}
            </button>
          )}
          <Link to="/catalog" className="btn-primary" style={{ backgroundColor: accent, color: 'var(--on-accent)' }}>
            {t('order.continue')}
          </Link>
        </div>
      </div>
    );
  }

  const order = state.order;
  const tone = statusTone(order.status, isDark);
  const statusKey = STATUS_KEYS.includes(order.status) ? order.status : 'pending';
  const address = order.shipping_address || {};
  const addressLines = [
    address.address_line1,
    address.address_line2,
    [address.city, address.region, address.postal_code].filter(Boolean).join(', '),
    address.country,
  ].filter(Boolean);

  return shell(
    <>
      {placed && (
        <div className="order-success panel" style={{ backgroundColor: surface, borderColor: border }}>
          <AuthNotice type="success">{t('order.placed')}</AuthNotice>
        </div>
      )}

      <div className="order-page">
        <div className="order-main">
          <section className="panel order-block" style={{ backgroundColor: surface, borderColor: border }}>
            <div className="order-head">
              <div>
                <span className="order-code" style={{ color: fg }}>{order.code}</span>
                <p className="order-date" style={{ color: muted }}>
                  {t('order.placedOn', { date: formatDate(order.created_at, language) })}
                </p>
              </div>
              <span
                className="order-status"
                style={{ color: tone.color, backgroundColor: tone.background }}
              >
                {t(`orderStatus.${statusKey}`)}
              </span>
            </div>

            <div className="order-meta">
              <div className="order-meta__row">
                <span style={{ color: muted }}>{t('order.paymentMethod')}</span>
                <strong style={{ color: fg }}>{t('order.cod')}</strong>
              </div>
              <div className="order-meta__row">
                <span style={{ color: muted }}>{t('order.paymentStatus')}</span>
                <strong style={{ color: fg }}>
                  {order.payment_status === 'paid' ? t('order.paid') : t('order.unpaid')}
                </strong>
              </div>
              <div className="order-meta__row">
                <span style={{ color: muted }}>{t('order.itemCount')}</span>
                <strong style={{ color: fg }}>{t('cart.itemCount', { count: order.item_count })}</strong>
              </div>
            </div>
          </section>

          <section className="panel order-block" style={{ backgroundColor: surface, borderColor: border }}>
            <h2 className="panel-title" style={{ color: fg }}>{t('order.items')}</h2>

            <ul className="order-items">
              {order.items.map((item) => (
                <li key={item.id} className="order-item" style={{ borderColor: border }}>
                  <span className="order-item__media" style={{ backgroundColor: inset }}>
                    <img src={item.image || '/Logo.png'} alt="" loading="lazy" />
                  </span>
                  <div className="order-item__body">
                    {item.product_id ? (
                      <Link to={`/product/${item.product_id}`} className="order-item__name" style={{ color: fg }}>
                        {item.name}
                      </Link>
                    ) : (
                      <span className="order-item__name" style={{ color: fg }}>{item.name}</span>
                    )}
                    <span style={{ color: muted }}>
                      {formatPrice(item.unit_price, language)} × {item.quantity}
                    </span>
                  </div>
                  <strong style={{ color: fg }}>{formatPrice(item.line_total, language)}</strong>
                </li>
              ))}
            </ul>

            <div className="order-totals">
              <div className="cart-summary-row">
                <span style={{ color: muted }}>{t('order.subtotal')}</span>
                <strong style={{ color: fg }}>{formatPrice(order.subtotal, language)}</strong>
              </div>
              {Number(order.auto_discount || 0) > 0 && (
                <div className="cart-summary-row cart-summary-row--discount">
                  <span style={{ color: 'var(--success)' }}>{t('discount.label')}</span>
                  <strong style={{ color: 'var(--success)' }}>−{formatPrice(order.auto_discount, language)}</strong>
                </div>
              )}
              {Number(order.voucher_discount || 0) > 0 && (
                <div className="cart-summary-row cart-summary-row--discount">
                  <span style={{ color: 'var(--success)' }}>{t('vouchers.appliedDiscount')}{order.discount_voucher_code ? ` (${order.discount_voucher_code})` : ''}</span>
                  <strong style={{ color: 'var(--success)' }}>−{formatPrice(order.voucher_discount, language)}</strong>
                </div>
              )}
              {Number(order.shipping_discount || 0) > 0 && (
                <div className="cart-summary-row cart-summary-row--discount">
                  <span style={{ color: 'var(--success)' }}>{t('vouchers.appliedShipping')}{order.shipping_voucher_code ? ` (${order.shipping_voucher_code})` : ''}</span>
                  <strong style={{ color: 'var(--success)' }}>−{formatPrice(order.shipping_discount, language)}</strong>
                </div>
              )}
              {Number(order.credits_earned || 0) > 0 && (
                <div className="cart-summary-row">
                  <span style={{ color: muted }}>{t('credits.earnedFromOrder')}</span>
                  <strong style={{ color: 'var(--success)' }}>+{Number(order.credits_earned).toLocaleString(language)} {t('credits.unit')}</strong>
                </div>
              )}
              {Number(order.auto_discount || 0) === 0 && Number(order.voucher_discount || 0) === 0 && Number(order.discount || 0) > 0 && (
                <div className="cart-summary-row cart-summary-row--discount">
                  <span style={{ color: 'var(--success)' }}>{t('discount.label')}</span>
                  <strong style={{ color: 'var(--success)' }}>−{formatPrice(order.discount, language)}</strong>
                </div>
              )}
              <div className="cart-summary-row">
                <span style={{ color: muted }}>{t('order.shippingFee')}</span>
                <strong style={{ color: fg }}>
                  {order.shipping_fee === 0 ? t('cart.free') : formatPrice(order.shipping_fee, language)}
                </strong>
              </div>
              <div className="cart-summary-row cart-summary-row--total" style={{ borderColor: border }}>
                <span style={{ color: fg }}>{t('order.total')}</span>
                <strong style={{ color: fg }}>{formatPrice(order.total, language)}</strong>
              </div>
            </div>
          </section>

          {order.notes && (
            <section className="panel order-block" style={{ backgroundColor: surface, borderColor: border }}>
              <h2 className="panel-title" style={{ color: fg }}>{t('order.notes')}</h2>
              <p style={{ color: muted, whiteSpace: 'pre-wrap', margin: 0 }}>{order.notes}</p>
            </section>
          )}
        </div>

        <aside className="order-side">
          <section className="panel order-block" style={{ backgroundColor: surface, borderColor: border }}>
            <h2 className="panel-title" style={{ color: fg }}>{t('order.shippingAddress')}</h2>
            <p className="order-address" style={{ color: fg }}>
              <strong>{address.full_name}</strong>
              {addressLines.map((line) => (
                <span key={line} style={{ color: muted }}>{line}</span>
              ))}
              {address.phone && <span style={{ color: muted }}>{address.phone}</span>}
              {address.email && <span style={{ color: muted }}>{address.email}</span>}
            </p>
          </section>

          <section className="panel order-block order-actions" style={{ backgroundColor: surface, borderColor: border }}>
            <p className="cart-note" style={{ color: muted }}>{t('order.codHint')}</p>
            <Link to="/catalog" className="btn-primary" style={{ backgroundColor: accent, color: 'var(--on-accent)' }}>
              {t('order.continue')}
            </Link>
            <Link to="/profile" className="btn-secondary" style={{ borderColor: border, color: fg }}>
              {t('order.viewProfile')}
            </Link>
          </section>
        </aside>
      </div>
    </>
  );
}
