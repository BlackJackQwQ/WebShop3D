import { useState } from 'react';
import { useTheme } from '../theme/ThemeContext';

export const PRODUCT_CATEGORIES = [
  'Printers',
  'Filament',
  'Resin',
  'Accessories',
  'Parts & Upgrades',
  'Printed Items',
];

const ALL_CATEGORIES = ['All', ...PRODUCT_CATEGORIES];

const PRODUCTS = Array.from({ length: 48 }, (_, i) => ({
  id: i + 1,
  name: `Product ${i + 1}`,
  price: `$${(20 + i * 3).toFixed(0)}`,
  img: '/Logo.png',
  category: PRODUCT_CATEGORIES[i % PRODUCT_CATEGORIES.length],
}));

export default function ProductDisplay({
  title = 'Products',
  category = 'All',
  onCategoryChange,
  showFilters = true,
  showTitle = true,
  padded = true,
  pageSize = 24,
}) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [internalCategory, setInternalCategory] = useState('All');
  const [visibleCount, setVisibleCount] = useState(pageSize);

  const activeCategory = onCategoryChange ? category : internalCategory;

  const selectCategory = (next) => {
    if (onCategoryChange) {
      onCategoryChange(next);
    } else {
      setInternalCategory(next);
    }
    setVisibleCount(pageSize);
  };

  const filtered = activeCategory === 'All'
    ? PRODUCTS
    : PRODUCTS.filter(p => p.category === activeCategory);

  const visible = filtered.slice(0, visibleCount);

  const itemStyle = {
    display: 'flex',
    flexDirection: 'column',
    padding: '0.75rem',
    backgroundColor: isDark ? '#1e293b' : '#ffffff',
    border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`,
    borderRadius: '0.5rem',
  };

  const chipStyle = (active) => ({
    padding: '0.4rem 0.75rem',
    borderRadius: '0.5rem',
    border: `1px solid ${active ? (isDark ? '#38bdf8' : '#0ea5e9') : (isDark ? '#334155' : '#cbd5e1')}`,
    backgroundColor: active ? (isDark ? '#0c4a6e' : '#e0f2fe') : (isDark ? '#0f172a' : '#f1f5f9'),
    color: isDark ? '#e2e8f0' : '#0f172a',
    cursor: 'pointer',
    font: 'inherit',
    fontSize: '0.85rem',
    fontWeight: active ? 600 : 500,
  });

  return (
    <section
      aria-label="Product Display"
      className={padded ? 'section-pad' : 'product-section'}
      style={{ paddingTop: '2rem', paddingBottom: '3rem' }}
    >
      {(showTitle || showFilters) && (
        <div className="product-head">
          {showTitle && (
            <h2 style={{ margin: 0, color: isDark ? '#e2e8f0' : '#0f172a' }}>{title}</h2>
          )}
          {showFilters && (
            <p style={{ margin: 0, fontSize: '0.8rem', color: isDark ? '#64748b' : '#94a3b8' }}>
              {filtered.length} {filtered.length === 1 ? 'product' : 'products'}
            </p>
          )}
        </div>
      )}

      {showFilters && (
        <div className="product-filters" role="group" aria-label="Filter by category">
          {ALL_CATEGORIES.map(c => (
            <button
              key={c}
              type="button"
              onClick={() => selectCategory(c)}
              aria-pressed={activeCategory === c}
              style={chipStyle(activeCategory === c)}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="product-empty" style={{ borderColor: isDark ? '#334155' : '#e2e8f0', color: isDark ? '#94a3b8' : '#64748b' }}>
          No products found in this category.
        </div>
      ) : (
        <div className={padded ? 'product-grid' : 'product-grid product-grid--flush'}>
          {visible.map(p => (
            <div key={p.id} style={itemStyle}>
              <img src={p.img} alt={p.name} style={{ width: '100%', height: '100px', objectFit: 'contain', borderRadius: '0.25rem' }} />
              <span style={{ fontWeight: 600, marginTop: '0.5rem', color: isDark ? '#e2e8f0' : '#0f172a' }}>{p.name}</span>
              <span style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: '0.85rem' }}>{p.price}</span>
              <span style={{ color: isDark ? '#64748b' : '#94a3b8', fontSize: '0.75rem' }}>{p.category}</span>
            </div>
          ))}
        </div>
      )}

      {visibleCount < filtered.length && (
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '1.25rem' }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setVisibleCount(c => c + pageSize)}
            style={{ padding: '0.7rem 2rem', fontWeight: 600 }}
          >
            Show More
          </button>
        </div>
      )}
    </section>
  );
}
