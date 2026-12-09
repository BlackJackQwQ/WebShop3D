import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatPrice } from '../../data/catalog';
import { useCart } from '../../cart/CartContext';
import ShippingProgress from './ShippingProgress';

export default function CartDrawer() {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { items, count, subtotal, isOpen, closeCart, setQuantity, remove, clear } = useCart();
  const closeRef = useRef(null);
  const isDark = theme === 'dark';

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';
  const surface = isDark ? '#1e293b' : '#ffffff';
  const accent = isDark ? '#38bdf8' : '#0ea5e9';

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKey = (event) => {
      if (event.key === 'Escape') closeCart();
    };

    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKey);
    closeRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKey);
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus();
    };
  }, [isOpen, closeCart]);

  if (!isOpen) return null;

  return (
    <div
      className="cart-drawer-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeCart();
      }}
    >
      <aside
        className="cart-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        style={{ backgroundColor: surface, borderColor: border, color: fg }}
      >
        <header className="cart-drawer__head" style={{ borderColor: border }}>
          <div>
            <h2 id="cart-drawer-title">{t('cart.title')}</h2>
            <span style={{ color: muted }}>{t('cart.itemCount', { count })}</span>
          </div>
          <div className="cart-drawer__head-actions">
            {items.length > 0 && (
              <button type="button" className="btn-link" onClick={clear} style={{ color: muted }}>
                {t('cart.clear')}
              </button>
            )}
            <button
              ref={closeRef}
              type="button"
              className="cart-drawer__close"
              onClick={closeCart}
              aria-label={t('cart.close')}
              style={{ backgroundColor: isDark ? '#0f172a' : '#f1f5f9', color: fg, borderColor: border }}
            >
              ×
            </button>
          </div>
        </header>

        {items.length === 0 ? (
          <div className="cart-drawer__empty" style={{ color: muted }}>
            <p>{t('cart.empty')}</p>
            <p className="cart-drawer__hint">{t('cart.emptyHint')}</p>
            <Link to="/catalog" className="btn-primary" onClick={closeCart} style={{ backgroundColor: accent, color: '#ffffff' }}>
              {t('cart.browse')}
            </Link>
          </div>
        ) : (
          <>
            <div style={{ padding: '0.75rem 1rem 0' }}>
              <ShippingProgress subtotal={subtotal} />
            </div>
            <ul className="cart-drawer__items">
              {items.map(item => (
                <li key={item.id} className="cart-line" style={{ borderColor: border }}>
                  <Link to={`/product/${item.id}`} onClick={closeCart} className="cart-line__media" style={{ backgroundColor: isDark ? '#0f172a' : '#f8fafc' }}>
                    <img src={item.image} alt="" loading="lazy" />
                  </Link>

                  <div className="cart-line__body">
                    <Link to={`/product/${item.id}`} onClick={closeCart} className="cart-line__name" style={{ color: fg }}>
                      {item.name}
                    </Link>
                    <span style={{ color: muted }}>{formatPrice(item.price, language)}</span>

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
                  </div>

                  <div className="cart-line__side">
                    <strong style={{ color: fg }}>{formatPrice(item.price * item.quantity, language)}</strong>
                    <button
                      type="button"
                      className="btn-link"
                      onClick={() => remove(item.id)}
                      aria-label={t('cart.removeItem', { name: item.name })}
                      style={{ color: muted }}
                    >
                      {t('cart.remove')}
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <footer className="cart-drawer__foot" style={{ borderColor: border }}>
              <div className="cart-summary-row">
                <span style={{ color: muted }}>{t('cart.subtotal')}</span>
                <strong style={{ color: fg }}>{formatPrice(subtotal, language)}</strong>
              </div>
              <Link to="/cart" className="btn-primary cart-drawer__cta" onClick={closeCart} style={{ backgroundColor: accent, color: '#ffffff' }}>
                {t('cart.viewCart')}
              </Link>
              <button type="button" className="btn-secondary" onClick={closeCart} style={{ borderColor: border, color: fg }}>
                {t('cart.continue')}
              </button>
              <p className="cart-note" style={{ color: muted }}>{t('cart.checkoutNote')}</p>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
