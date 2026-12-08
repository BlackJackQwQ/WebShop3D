import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useCategories } from '../../categories/CategoryContext';
import { discountPercent, formatPrice } from '../../data/catalog';
import { useCart } from '../../cart/CartContext';

export default function QuickViewModal({ product, onClose }) {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { label: categoryLabel } = useCategories();
  const { add } = useCart();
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

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';
  const accent = isDark ? '#38bdf8' : '#0ea5e9';
  const discount = discountPercent(product);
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
        style={{ backgroundColor: isDark ? '#1e293b' : '#ffffff', borderColor: border, color: fg }}
      >
        <button
          ref={closeRef}
          type="button"
          className="quickview__close"
          onClick={onClose}
          aria-label={t('product.closeQuickView')}
          style={{ backgroundColor: isDark ? '#0f172a' : '#f1f5f9', color: fg, borderColor: border }}
        >
          ×
        </button>

        <div className="quickview__media" style={{ backgroundColor: isDark ? '#0f172a' : '#f8fafc' }}>
          <img src={product.image} alt={product.name} />
        </div>

        <div className="quickview__body">
          <span className="quickview__category" style={{ color: muted }}>{categoryLabel(product.category)}</span>
          <h2 id="quickview-title" style={{ color: fg }}>{product.name}</h2>

          <span className="quickview__rating" style={{ color: muted }}>
            ★ {Number(product.rating || 0).toFixed(1)} · {product.reviewCount || 0} {t('product.reviews')}
          </span>

          <div className="quickview__price">
            <strong style={{ color: fg }}>{formatPrice(product.price, language)}</strong>
            {discount > 0 && (
              <>
                <s style={{ color: muted }}>{formatPrice(product.compareAtPrice, language)}</s>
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
              style={{ backgroundColor: accent, color: '#ffffff' }}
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
