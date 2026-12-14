import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useCategories } from '../../categories/CategoryContext';
import { formatPrice } from '../../data/catalog';
import { useCart } from '../../cart/CartContext';
import { useDealsContext } from '../../hooks/DealsContext';

export default function QuickViewModal({ product, onClose }) {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { label: categoryLabel } = useCategories();
  const { add } = useCart();
  const { discountFor, effectivePrice } = useDealsContext();
  const isDark = theme === 'dark';
  const closeRef = useRef(null);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!product) return undefined;

    const handleKey = (event) => {
      if (event.key === 'Escape') onClose();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKey);
    closeRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKey);
    };
  }, [product, onClose]);

  useEffect(() => {
    setAdded(false);
  }, [product?.id]);

  useEffect(() => {
    if (!added) return undefined;
    const timer = setTimeout(() => setAdded(false), 2200);
    return () => clearTimeout(timer);
  }, [added]);

  if (!product) return null;

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const accent = 'var(--accent)';
  const dealDiscount = discountFor(product);
  const displayPrice = effectivePrice(product);
  const discount = product.price > 0 ? Math.round((dealDiscount / product.price) * 100) : 0;
  const to = `/product/${product.id}`;
  const highlights = [
    { title: t('product.shipsIn'), text: t('product.fromWarehouse') },
    { title: t('product.returns'), text: t('product.noQuestions') },
    { title: t('product.secureCheckout'), text: t('product.encrypted') },
  ];

  return (
    <div
      className="quickview-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="quickview"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quickview-title"
        style={{ backgroundColor: 'var(--surface)', borderColor: border, color: fg }}
      >
        <button
          ref={closeRef}
          type="button"
          className="quickview__close"
          onClick={onClose}
          aria-label={t('product.closeQuickView')}
          style={{ backgroundColor: 'var(--surface-2)', color: fg, borderColor: border }}
        >
          ×
        </button>

        <div className="quickview__media" style={{ backgroundColor: 'var(--bg)' }}>
          <img src={product.image} alt={product.name} />
        </div>

        <div className="quickview__body">
          <span className="quickview__category" style={{ color: muted }}>{categoryLabel(product.category)}</span>
          <h2 id="quickview-title" style={{ color: fg }}>{product.name}</h2>

          <span className="quickview__rating" style={{ color: muted }}>
            ★ {Number(product.rating || 0).toFixed(1)} · {product.reviewCount || 0} {t('product.reviews')}
          </span>

          <div className="quickview__price">
            <strong style={{ color: fg }}>{formatPrice(displayPrice, language)}</strong>
            {dealDiscount > 0 && (
              <>
                <s style={{ color: muted }}>{formatPrice(product.price, language)}</s>
                <span className="quickview__discount" style={{ backgroundColor: accent }}>
                  -{discount}%
                </span>
              </>
            )}
          </div>

          <p className="quickview__description" style={{ color: muted }}>
            {product.description || t('product.defaultDescription')}
          </p>

          <div className="quickview__highlights">
            {highlights.map(item => (
              <div key={item.title} className="quickview__highlight" style={{ borderColor: border }}>
                <strong style={{ color: fg }}>{item.title}</strong>
                <span style={{ color: muted }}>{item.text}</span>
              </div>
            ))}
          </div>

          <div className="quickview__actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                add(product);
                setAdded(true);
              }}
              style={{ backgroundColor: accent, color: 'var(--on-accent)' }}
            >
              {added ? t('cart.added') : t('cart.add')}
            </button>
            <Link
              to={to}
              className="btn-secondary"
              onClick={onClose}
              style={{ borderColor: border, color: fg }}
            >
              {t('product.viewProduct')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
