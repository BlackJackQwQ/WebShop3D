import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import PageShell from '../components/layout/PageShell';
import ProductGrid from '../components/products/ProductGrid';
import SectionState from '../components/home/SectionState';
import DataNotice from '../components/home/DataNotice';
import useCatalog from '../hooks/useCatalog';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { useCategories } from '../categories/CategoryContext';
import {
  SORT_OPTIONS,
  countNewArrivals,
  countOnSale,
  selectCategoryCounts,
  sortProducts,
} from '../data/catalog';

export default function CatalogPage() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const { categories, label, nameFor, slugFor } = useCategories();
  const isDark = theme === 'dark';
  const [params, setParams] = useSearchParams();
  const { products, loading, error, reload } = useCatalog();

  useDocumentTitle(t('catalog.title'));

  const categoryParam = params.get('category') || 'All';
  const category = categoryParam === 'All' ? 'All' : nameFor(categoryParam);
  const activeSlug = categoryParam === 'All' ? 'All' : slugFor(categoryParam);
  const query = params.get('q') || '';
  const sort = params.get('sort') || 'featured';

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';
  const activeBg = isDark ? '#0c4a6e' : '#e0f2fe';

  const counts = selectCategoryCounts(products, categories.map(item => item.name_en));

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
    ? t('catalog.resultsFor', { query })
    : category === 'All'
      ? t('catalog.allProducts')
      : label(category);

  return (
    <PageShell
      wide
      eyebrow={t('catalog.eyebrow')}
      title={t('catalog.title')}
      subtitle={t('catalog.subtitle')}
    >
      {!loading && error && (
        <DataNotice error onRetry={reload} />
      )}

      <div className="catalog-shell">
        <aside className="catalog-sidebar">
          <section className="panel" style={{ backgroundColor: isDark ? '#1e293b' : '#ffffff', borderColor: border }}>
            <h2 className="panel-title" style={{ color: fg }}>{t('catalog.categories')}</h2>
            <div className="catalog-filter-list">
              {[{ slug: 'All', name_en: 'All' }, ...categories].map(item => {
                const active = activeSlug === item.slug;
                return (
                  <button
                    key={item.slug}
                    type="button"
                    className="catalog-filter"
                    onClick={() => updateParam('category', item.slug)}
                    aria-pressed={active}
                    style={{
                      backgroundColor: active ? activeBg : 'transparent',
                      color: active ? (isDark ? '#7dd3fc' : '#0369a1') : fg,
                      fontWeight: active ? 600 : 500,
                    }}
                  >
                    <span>{item.slug === 'All' ? t('catalog.allProducts') : label(item.name_en)}</span>
                    <span style={{ fontSize: '0.75rem', color: muted }}>{counts[item.name_en] || 0}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="panel" style={{ backgroundColor: isDark ? '#1e293b' : '#ffffff', borderColor: border }}>
            <h2 className="panel-title" style={{ color: fg }}>{t('catalog.availability')}</h2>
            <div className="catalog-meta">
              {[
                [t('catalog.inStock'), String(products.length)],
                [t('catalog.onSale'), String(countOnSale(products))],
                [t('catalog.newArrivals'), String(countNewArrivals(products))],
              ].map(([label, value]) => (
                <div key={label} className="catalog-meta-row">
                  <span style={{ color: muted }}>{label}</span>
                  <strong style={{ color: fg }}>{value}</strong>
                </div>
              ))}
            </div>
          </section>
        </aside>

        <section className="catalog-results" aria-label={t('catalog.aria')}>
          <div className="catalog-toolbar">
            <div>
              <strong style={{ color: fg, fontSize: '0.95rem' }}>{heading}</strong>
              <span style={{ marginLeft: '0.5rem', fontSize: '0.8rem', color: muted }}>
                {loading
                  ? t('common.loading')
                  : t(visible.length === 1 ? 'catalog.itemsOne' : 'catalog.itemsMany', { count: visible.length })}
              </span>
            </div>

            <label className="catalog-sort" style={{ color: muted }}>
              <span>{t('catalog.sort')}</span>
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
                  <option key={option.id} value={option.id}>{t(option.labelKey)}</option>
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
                {query
                  ? t('catalog.search', { query })
                  : t('catalog.category', { category: label(category) })}
              </span>
              <button type="button" className="btn-link" onClick={resetFilters}>
                {t('catalog.clearFilters')}
              </button>
            </div>
          )}

          {loading ? (
            <SectionState variant="loading" count={6} />
          ) : visible.length > 0 ? (
            <ProductGrid products={visible} />
          ) : (
            <div className="product-empty" style={{ borderColor: border, color: muted }}>
              <p style={{ marginBottom: '0.75rem' }}>{t('catalog.empty')}</p>
              <button type="button" className="btn-secondary" style={{ color: fg, borderColor: border }} onClick={resetFilters}>
                {t('catalog.clearFilters')}
              </button>
            </div>
          )}
        </section>
      </div>
    </PageShell>
  );
}
