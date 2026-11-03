import { useState } from 'react';
import { useTheme } from '../theme/ThemeContext';
import ProductDisplay, { PRODUCT_CATEGORIES } from '../components/ProductDisplay';
import PageShell from '../components/layout/PageShell';

const CATEGORY_COUNTS = PRODUCT_CATEGORIES.reduce((acc, category) => {
  acc[category] = 8;
  return acc;
}, {});

export default function CatalogPage() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [category, setCategory] = useState('All');

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';
  const activeBg = isDark ? '#0c4a6e' : '#e0f2fe';

  const categories = [
    { name: 'All', count: 48 },
    ...PRODUCT_CATEGORIES.map(name => ({ name, count: CATEGORY_COUNTS[name] || 0 })),
  ];

  return (
    <PageShell
      wide
      eyebrow="Store"
      title="Catalog"
      subtitle="Browse all products in the WebShop3D store and narrow them by category."
    >
      <div className="catalog-shell">
        <aside className="catalog-sidebar">
          <section className="panel" style={{ backgroundColor: isDark ? '#1e293b' : '#ffffff', borderColor: border }}>
            <h2 className="panel-title" style={{ color: fg }}>Categories</h2>
            <div className="catalog-filter-list">
              {categories.map(item => {
                const active = category === item.name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    className="catalog-filter"
                    onClick={() => setCategory(item.name)}
                    aria-pressed={active}
                    style={{
                      backgroundColor: active ? activeBg : 'transparent',
                      color: active ? (isDark ? '#7dd3fc' : '#0369a1') : fg,
                      fontWeight: active ? 600 : 500,
                    }}
                  >
                    <span>{item.name}</span>
                    <span style={{ fontSize: '0.75rem', color: muted }}>{item.count}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="panel" style={{ backgroundColor: isDark ? '#1e293b' : '#ffffff', borderColor: border }}>
            <h2 className="panel-title" style={{ color: fg }}>Availability</h2>
            <div className="catalog-meta">
              {[
                ['In stock', '42'],
                ['On sale', '11'],
                ['New arrivals', '8'],
              ].map(([label, value]) => (
                <div key={label} className="catalog-meta-row">
                  <span style={{ color: muted }}>{label}</span>
                  <strong style={{ color: fg }}>{value}</strong>
                </div>
              ))}
            </div>
          </section>
        </aside>

        <section className="catalog-results" aria-label="Catalog results">
          <div className="catalog-toolbar">
            <div>
              <strong style={{ color: fg, fontSize: '0.95rem' }}>
                {category === 'All' ? 'All products' : category}
              </strong>
              <span style={{ marginLeft: '0.5rem', fontSize: '0.8rem', color: muted }}>
                {category === 'All' ? 48 : CATEGORY_COUNTS[category]} items
              </span>
            </div>
            <span style={{ fontSize: '0.8rem', color: muted }}>
              Sorted by featured
            </span>
          </div>

          <ProductDisplay
            category={category}
            onCategoryChange={setCategory}
            showFilters={false}
            showTitle={false}
            padded={false}
          />
        </section>
      </div>
    </PageShell>
  );
}
