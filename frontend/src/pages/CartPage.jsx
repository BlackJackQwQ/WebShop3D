import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { formatPrice } from '../data/catalog';
import { useCart } from '../cart/CartContext';
import { orderTotal, shippingFeeFor } from '../orders/pricing';
import useDocumentTitle from '../hooks/useDocumentTitle';
import PageShell from '../components/layout/PageShell';
import ShippingProgress from '../components/cart/ShippingProgress';

export default function CartPage() {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { items, count, subtotal, setQuantity, remove, clear } = useCart();
  const isDark = theme === 'dark';

  useDocumentTitle(t('cart.title'));

  const shipping = shippingFeeFor(subtotal);
  const total = orderTotal(subtotal);

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';
  const surface = isDark ? '#1e293b' : '#ffffff';
  const accent = isDark ? '#38bdf8' : '#0ea5e9';

  return (
    <PageShell
      wide
      eyebrow={t('cart.eyebrow')}
      title={t('cart.title')}
      subtitle={t('cart.subtitle')}
      actions={
        items.length > 0 ? (
          <button type="button" className="btn-secondary" onClick={clear} style={{ borderColor: border, color: fg }}>
            {t('cart.clear')}
          </button>
        ) : null
      }
    >
      {items.length === 0 ? (
        <div className="cart-empty panel" style={{ backgroundColor: surface, borderColor: border, color: muted }}>
          <p className="cart-empty__title" style={{ color: fg }}>{t('cart.empty')}</p>
          <p>{t('cart.emptyHint')}</p>
          <Link to="/catalog" className="btn-primary" style={{ backgroundColor: accent, color: '#ffffff' }}>
            {t('cart.browse')}
          </Link>
        </div>
      ) : (
        <div className="cart-page">
          <ul className="cart-page__list panel" style={{ backgroundColor: surface, borderColor: border }}>
            {items.map(item => (
              <li key={item.id} className="cart-row" style={{ borderColor: border }}>
                <Link to={`/product/${item.id}`} className="cart-row__media" style={{ backgroundColor: isDark ? '#0f172a' : '#f8fafc' }}>
                  <img src={item.image} alt="" loading="lazy" />
                </Link>

                <div className="cart-row__body">
                  <Link to={`/product/${item.id}`} className="cart-row__name" style={{ color: fg }}>{item.name}</Link>
                  <span style={{ color: muted }}>{formatPrice(item.price, language)}</span>
                </div>

                <div className="cart-qty" role="group" aria-label={t('cart.quantity')}>
                  <button
                    type="button"
                    onClick={() => setQuantity(item.id, item.quantity - 1)}
                    aria-label={t('cart.decrease', { name: item.name })}
                    style={{ borderColor: border, color: fg }}
                  >
                    −
                  </button>
                  <span aria-live="polite" style={{ color: fg }}>{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity(item.id, item.quantity + 1)}
                    aria-label={t('cart.increase', { name: item.name })}
                    style={{ borderColor: border, color: fg }}
                  >
                    +
                  </button>
                </div>

                <strong className="cart-row__total" style={{ color: fg }}>
                  {formatPrice(item.price * item.quantity, language)}
                </strong>

                <button
                  type="button"
                  className="btn-link cart-row__remove"
                  onClick={() => remove(item.id)}
                  aria-label={t('cart.removeItem', { name: item.name })}
                  style={{ color: muted }}
                >
                  {t('cart.remove')}
                </button>
              </li>
            ))}
          </ul>

          <aside className="cart-summary panel" style={{ backgroundColor: surface, borderColor: border }}>
            <h2 className="panel-title" style={{ color: fg }}>{t('cart.summary')}</h2>
            <ShippingProgress subtotal={subtotal} />
            <div className="cart-summary-row">
              <span style={{ color: muted }}>{t('cart.itemsLabel')}</span>
              <strong style={{ color: fg }}>{t('cart.itemCount', { count })}</strong>
            </div>
            <div className="cart-summary-row">
              <span style={{ color: muted }}>{t('cart.subtotal')}</span>
              <strong style={{ color: fg }}>{formatPrice(subtotal, language)}</strong>
            </div>
            <div className="cart-summary-row">
              <span style={{ color: muted }}>{t('cart.shipping')}</span>
              <strong style={{ color: fg }}>
                {shipping === 0 ? t('cart.free') : formatPrice(shipping, language)}
              </strong>
            </div>
            <div className="cart-summary-row cart-summary-row--total" style={{ borderColor: border }}>
              <span style={{ color: fg }}>{t('cart.total')}</span>
              <strong style={{ color: fg }}>{formatPrice(total, language)}</strong>
            </div>

            <Link to="/checkout" className="btn-primary" style={{ backgroundColor: accent, color: '#ffffff' }}>
              {t('cart.checkout')}
            </Link>
            <p className="cart-note" style={{ color: muted }}>{t('cart.checkoutNote')}</p>
            <Link to="/catalog" className="btn-secondary" style={{ borderColor: border, color: fg }}>
              {t('cart.continue')}
            </Link>
          </aside>
        </div>
      )}
    </PageShell>
  );
}
