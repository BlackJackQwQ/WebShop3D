import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useCategories } from '../../categories/CategoryContext';
import { discountPercent, formatPrice } from '../../data/catalog';
import { recordView } from '../../hooks/useRecentlyViewed';
import { useCart } from '../../cart/CartContext';
import { useQuickView } from './QuickViewContext';
import { StarIcon } from '../icons/FlatIcons';

export default function ProductCard({ product, rank }) {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { label: categoryLabel } = useCategories();
  const { add } = useCart();
  const { open } = useQuickView();
  const [added, setAdded] = useState(false);
  const isDark = theme === 'dark';

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';
  const accent = isDark ? '#38bdf8' : '#0ea5e9';

  const discount = discountPercent(product);
  const badge = rank
    ? `#${rank}`
    : discount > 0
      ? `-${discount}%`
      : product.featured
        ? t('product.featured')
        : null;
  const to = `/product/${product.id}`;
  const saveView = () => recordView(product.id);

  useEffect(() => {
    if (!added) return undefined;
    const timer = setTimeout(() => setAdded(false), 1800);
    return () => clearTimeout(timer);
  }, [added]);

  return (
    <article
      className="product-card"
      style={{
        backgroundColor: isDark ? '#1e293b' : '#ffffff',
        border: `1px solid ${border}`,
        color: fg,
      }}
    >
      <div
        className="product-card__media"
        style={{ backgroundColor: isDark ? '#0f172a' : '#f8fafc' }}
      >
        <Link to={to} onClick={saveView} aria-label={t('product.viewAria', { name: product.name })}>
          <img src={product.image} alt={product.name} loading="lazy" />
        </Link>
        {badge && (
          <span className="product-card__badge" style={{ backgroundColor: accent }}>
            {badge}
          </span>
        )}
        <button
          type="button"
          className="product-card__quick"
          onClick={() => open(product)}
          aria-haspopup="dialog"
          aria-label={t('product.quickViewAria', { name: product.name })}
        >
          {t('product.quickView')}
        </button>
      </div>

      <div className="product-card__body">
        <span className="product-card__category" style={{ color: muted }}>{categoryLabel(product.category)}</span>
        <Link to={to} onClick={saveView} className="product-card__name" style={{ color: fg }}>
          {product.name}
        </Link>

        <div className="product-card__price-row">
          <strong style={{ color: fg }}>{formatPrice(product.price, language)}</strong>
          {discount > 0 && (
            <s style={{ color: muted, fontSize: '0.78rem' }}>{formatPrice(product.compareAtPrice, language)}</s>
          )}
        </div>

        <span className="product-card__rating" style={{ color: muted, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
          <span style={{ color: '#f59e0b', display: 'inline-flex' }}><StarIcon size={12} /></span>
          <span>{Number(product.rating || 0).toFixed(1)} · {product.reviewCount || 0} {t('product.reviews')}</span>
        </span>

        <button
          type="button"
          className={`product-card__add${added ? ' product-card__add--added' : ''}`}
          onClick={() => {
            add(product);
            setAdded(true);
          }}
          aria-label={t('cart.addNamed', { name: product.name })}
          style={
            added
              ? { borderColor: accent, backgroundColor: accent, color: '#ffffff' }
              : { borderColor: border, color: fg }
          }
        >
          {added ? t('cart.added') : t('cart.add')}
        </button>
      </div>
    </article>
  );
}
