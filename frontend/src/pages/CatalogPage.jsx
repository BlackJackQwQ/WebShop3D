import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import PageShell from '../components/layout/PageShell';
import ProductGrid from '../components/products/ProductGrid';
import SectionState from '../components/home/SectionState';
import useCatalog from '../hooks/useCatalog';
import {
  CATEGORIES,
  SORT_OPTIONS,
  countNewArrivals,
  countOnSale,
  selectCategoryCounts,
  sortProducts,
} from '../data/catalog';

export default function CatalogPage() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const [params, setParams] = useSearchParams();
  const { products, loading } = useCatalog();

  const category = params.get('category') || 'All';
  const query = params.get('q') || '';
  const sort = params.get('sort') || 'featured';

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';
  const activeBg = isDark ? '#0c4a6e' : '#e0f2fe';

  const counts = selectCategoryCounts(products);

  const visible = useMemo(() => {
    let list = products;

    if (category !== 'All') {
      list = list.filter(product => product.category === category);
    }

    if (query.trim()) {
      const needle = query.trim().toLowerCase();
      list = list.filter(product =>
        `${product.name} ${product.description || ''}`.toLowerCase().includes(needle)
      );
    }

    return sortProducts(list, sort);
  }, [products, category, query, sort]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    const keepDefault = value === '' || value === 'All' || (key === 'sort' && value === 'featured');
    if (keepDefault) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const resetFilters = () => setParams(new URLSearchParams(), { replace: true });

  const heading = query
    ? `Results for “${query}”`
    : category === 'All'
      ? 'All products'
      : category;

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
              {['All', ...CATEGORIES].map(name => {
                const active = category === name;
                return (
                  <button
                    key={name}
                    type="button"
                    className="catalog-filter"
                    onClick={() => updateParam('category', name)}
                    aria-pressed={active}
                    style={{
                      backgroundColor: active ? activeBg : 'transparent',
                      color: active ? (isDark ? '#7dd3fc' : '#0369a1') : fg,
                      fontWeight: active ? 600 : 500,
                    }}
                  >
                    <span>{name}</span>
                    <span style={{ fontSize: '0.75rem', color: muted }}>{counts[name] || 0}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="panel" style={{ backgroundColor: isDark ? '#1e293b' : '#ffffff', borderColor: border }}>
            <h2 className="panel-title" style={{ color: fg }}>Availability</h2>
            <div className="catalog-meta">
              {[
                ['In stock', String(products.length)],
                ['On sale', String(countOnSale(products))],
                ['New arrivals', String(countNewArrivals(products))],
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
              <strong style={{ color: fg, fontSize: '0.95rem' }}>{heading}</strong>
              <span style={{ marginLeft: '0.5rem', fontSize: '0.8rem', color: muted }}>
                {loading ? 'Loading…' : `${visible.length} ${visible.length === 1 ? 'item' : 'items'}`}
              </span>
            </div>

            <label className="catalog-sort" style={{ color: muted }}>
              <span>Sort</span>
              <select
                value={sort}
                onChange={event => updateParam('sort', event.target.value)}
                style={{
                  borderColor: border,
                  backgroundColor: isDark ? '#1e293b' : '#ffffff',
                  color: fg,
                }}
              >
                {SORT_OPTIONS.map(option => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </select>
            </label>
          </div>

          {(query || category !== 'All') && (
            <div
              className="catalog-query"
              style={{ borderColor: border, backgroundColor: isDark ? '#1e293b' : '#f8fafc', color: muted }}
            >
              <span>
                {query ? `Search: ${query}` : `Category: ${category}`}
              </span>
              <button type="button" className="btn-link" onClick={resetFilters}>
                Clear filters
              </button>
            </div>
          )}

          {loading ? (
            <SectionState variant="loading" count={6} />
          ) : visible.length > 0 ? (
            <ProductGrid products={visible} />
          ) : (
            <div className="product-empty" style={{ borderColor: border, color: muted }}>
              <p style={{ marginBottom: '0.75rem' }}>No products match these filters.</p>
              <button type="button" className="btn-secondary" style={{ color: fg, borderColor: border }} onClick={resetFilters}>
                Clear filters
              </button>
            </div>
          )}
        </section>
      </div>
    </PageShell>
  );
}
