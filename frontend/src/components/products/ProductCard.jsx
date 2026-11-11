import { Link } from 'react-router-dom';
import { useTheme } from '../../theme/ThemeContext';
import { discountPercent, formatPrice } from '../../data/catalog';
import { recordView } from '../../hooks/useRecentlyViewed';
import { useQuickView } from './QuickViewContext';

export default function ProductCard({ product, rank }) {
  const { theme } = useTheme();
  const { open } = useQuickView();
  const isDark = theme === 'dark';

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';
  const accent = isDark ? '#38bdf8' : '#0ea5e9';

  const discount = discountPercent(product);
  const badge = rank ? `#${rank}` : discount > 0 ? `-${discount}%` : product.featured ? 'Featured' : null;
  const to = `/catalog?q=${encodeURIComponent(product.name)}`;
  const saveView = () => recordView(product.id);

  return (
    <article
      className="product-card"
      style={{
        backgroundColor: isDark ? '#1e293b' : '#ffffff',
        border: `1px solid ${border}`,
        color: fg,
      }}
    >
      <div className="product-card__media">
        <Link to={to} onClick={saveView} aria-label={`View ${product.name}`}>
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
          aria-label={`Quick view ${product.name}`}
        >
          Quick view
        </button>
      </div>

      <div className="product-card__body">
        <span className="product-card__category" style={{ color: muted }}>{product.category}</span>
        <Link to={to} onClick={saveView} className="product-card__name" style={{ color: fg }}>
          {product.name}
        </Link>

        <div className="product-card__price-row">
          <strong style={{ color: fg }}>{formatPrice(product.price)}</strong>
          {discount > 0 && (
            <s style={{ color: muted, fontSize: '0.78rem' }}>{formatPrice(product.compareAtPrice)}</s>
          )}
        </div>

        <span className="product-card__rating" style={{ color: muted }}>
          ★ {Number(product.rating || 0).toFixed(1)} · {product.reviewCount || 0} reviews
        </span>
      </div>
    </article>
  );
}
