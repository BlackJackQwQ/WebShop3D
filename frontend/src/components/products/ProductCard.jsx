import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useCategories } from '../../categories/CategoryContext';
import { formatPrice } from '../../data/catalog';
import { useDealsContext } from '../../hooks/DealsContext';
import { recordView } from '../../hooks/useRecentlyViewed';
import { useCart } from '../../cart/CartContext';
import { useQuickView } from './QuickViewContext';
import { useWishlist } from '../../wishlist/WishlistContext';
import { StarIcon, HeartIcon } from '../icons/FlatIcons';

export default function ProductCard({ product, rank }) {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { label: categoryLabel } = useCategories();
  const { add } = useCart();
  const { open } = useQuickView();
  const { has, toggle } = useWishlist();
  const wished = has(product.id);
  const [added, setAdded] = useState(false);
  const isDark = theme === 'dark';

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const accent = 'var(--accent)';

  const { discountFor, effectivePrice } = useDealsContext();
  const dealDiscount = discountFor(product);
  const displayPrice = effectivePrice(product);
  const dealPercent = product.price > 0 ? Math.round((dealDiscount / product.price) * 100) : 0;
  const badge = rank
    ? `#${rank}`
    : dealPercent > 0
      ? `-${dealPercent}%`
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
        backgroundColor: 'var(--surface)',
        border: `1px solid ${border}`,
        color: fg,
      }}
    >
      <div
        className="product-card__media"
        style={{ backgroundColor: 'var(--bg)' }}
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
          className={`product-card__wish${wished ? ' is-active' : ''}`}
          onClick={() => toggle(product.id)}
          aria-pressed={wished}
          aria-label={`${t('wishlist.toggle')}: ${product.name}`}
        >
          <HeartIcon size={15} filled={wished} />
        </button>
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
          <strong style={{ color: fg }}>{formatPrice(displayPrice, language)}</strong>
          {dealDiscount > 0 && (
            <s style={{ color: muted, fontSize: '0.78rem' }}>{formatPrice(product.price, language)}</s>
          )}
        </div>

        <span className="product-card__rating" style={{ color: muted, display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
          <span style={{ color: 'var(--star)', display: 'inline-flex' }}><StarIcon size={12} /></span>
          <span>{Number(product.rating || 0).toFixed(1)} · {product.reviewCount || 0} {t('product.reviews')}</span>
        </span>

        <button
          type="button"
          className={`product-card__add${added ? ' product-card__add--added' : ''}`}
          disabled={product.stock !== undefined && product.stock <= 0}
          onClick={() => {
            add(product);
            setAdded(true);
          }}
          aria-label={t('cart.addNamed', { name: product.name })}
          style={
            added
              ? { borderColor: accent, backgroundColor: accent, color: 'var(--on-accent)' }
              : { borderColor: border, color: fg }
          }
        >
          {product.stock !== undefined && product.stock <= 0
            ? t('product.outOfStock')
            : added ? t('cart.added') : t('cart.add')}
        </button>
      </div>
    </article>
  );
}
