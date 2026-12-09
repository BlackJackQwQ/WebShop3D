import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import PageShell from '../components/layout/PageShell';
import ProductGrid from '../components/products/ProductGrid';
import SectionState from '../components/home/SectionState';
import DataNotice from '../components/home/DataNotice';
import { SearchIcon } from '../components/icons/FlatIcons';
import useCatalog from '../hooks/useCatalog';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { useCategories } from '../categories/CategoryContext';
import {
  SORT_OPTIONS,
  countOnSale,
  discountPercent,
  selectCategoryCounts,
  sortProducts,
} from '../data/catalog';

const PRICE_RANGES = [
  { id: 'all', en: 'All prices', vi: 'Mọi mức giá', match: () => true },
  { id: 'under25', en: 'Under $25', vi: 'Dưới $25', match: (p) => p < 25 },
  { id: '25to100', en: '$25 – $100', vi: '$25 – $100', match: (p) => p >= 25 && p <= 100 },
  { id: 'over100', en: '$100+', vi: 'Trên $100', match: (p) => p > 100 },
];

export default function CatalogPage() {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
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
  const priceRange = params.get('price') || 'all';
  const onlySale = params.get('sale') === '1';

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';
  const surface = isDark ? '#1e293b' : '#ffffff';
  const accent = isDark ? '#38bdf8' : '#0ea5e9';
  const activeBg = isDark ? '#0c4a6e' : '#e0f2fe';
  const activeFg = isDark ? '#7dd3fc' : '#0369a1';

  const counts = selectCategoryCounts(products, categories.map(item => item.name_en));
  const saleCount = countOnSale(products);

  const visible = useMemo(() => {
    let list = products;

    if (category !== 'All') {
      list = list.filter(product => product.category === category);
    }

    if (onlySale) {
      list = list.filter(product => discountPercent(product) > 0);
    }

    const range = PRICE_RANGES.find(r => r.id === priceRange);
    if (range && range.id !== 'all') {
      list = list.filter(product => range.match(Number(product.price || 0)));
    }

    if (query.trim()) {
      const needle = query.trim().toLowerCase();
      list = list.filter(product =>
        `${product.name} ${product.description || ''}`.toLowerCase().includes(needle)
      );
    }

    return sortProducts(list, sort);
  }, [products, category, onlySale, priceRange, query, sort]);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    const keepDefault =
      value === ''
      || value === 'All'
      || (key === 'sort' && value === 'featured')
      || (key === 'price' && value === 'all')
      || (key === 'sale' && !value);
    if (keepDefault) next.delete(key);
    else next.set(key, String(value));
    setParams(next, { replace: true });
  };

  const resetFilters = () => setParams(new URLSearchParams(), { replace: true });
  const hasFilters = Boolean(query || category !== 'All' || priceRange !== 'all' || onlySale || sort !== 'featured');

  const controlStyle = {
    height: '38px',
    boxSizing: 'border-box',
    borderColor: border,
    backgroundColor: surface,
    color: fg,
  };

  return (
    <PageShell
      wide
      eyebrow={t('catalog.eyebrow')}
      title={t('catalog.title')}
      subtitle={t('catalog.subtitle')}
    >
      {!loading && error && <DataNotice error onRetry={reload} />}

      <div className="catalog-modern">
        {/* Top Filter Bar */}
        <div
          className="catalog-bar panel"
          style={{ backgroundColor: surface, borderColor: border }}
        >
          {/* Row 1: Category chips + On Sale toggle */}
          <div className="catalog-chips" role="tablist" aria-label={t('catalog.categories')}>
            {[{ slug: 'All', name_en: 'All' }, ...categories].map(item => {
              const active = activeSlug === item.slug;
              const count = item.slug === 'All' ? products.length : (counts[item.name_en] || 0);
              return (
                <button
                  key={item.slug}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className="catalog-chip"
                  onClick={() => updateParam('category', item.slug)}
                  style={{
                    borderColor: active ? accent : border,
                    backgroundColor: active ? activeBg : 'transparent',
                    color: active ? activeFg : fg,
                  }}
                >
                  <span>{item.slug === 'All' ? t('catalog.allProducts') : label(item.name_en)}</span>
                  <span className="catalog-chip__count" style={{ color: active ? activeFg : muted }}>
                    {count}
                  </span>
                </button>
              );
            })}

            {saleCount > 0 && (
              <button
                type="button"
                aria-pressed={onlySale}
                className="catalog-chip"
                onClick={() => updateParam('sale', onlySale ? '' : '1')}
                style={{
                  borderColor: onlySale ? accent : border,
                  backgroundColor: onlySale ? accent : 'transparent',
                  color: onlySale ? '#ffffff' : fg,
                }}
              >
                <span>{t('catalog.onSale')}</span>
                <span className="catalog-chip__count" style={{ color: onlySale ? '#ffffff' : muted }}>
                  {saleCount}
                </span>
              </button>
            )}
          </div>

          {/* Row 2: Search + Price + Sort + Result count */}
          <div className="catalog-controls" style={{ borderTopColor: border }}>
            <div className="catalog-search-wrap" style={{ borderColor: border, backgroundColor: isDark ? '#0f172a' : '#f8fafc' }}>
              <span style={{ color: muted, display: 'inline-flex' }}><SearchIcon size={15} /></span>
              <input
                type="search"
                value={query}
                onChange={event => updateParam('q', event.target.value)}
                placeholder={t('nav.searchProducts')}
                aria-label={t('nav.searchProducts')}
                style={{ color: fg }}
              />
            </div>

            <div className="catalog-controls__right">
              <select
                aria-label={language === 'vi' ? 'Lọc theo giá' : 'Filter by price'}
                value={priceRange}
                onChange={event => updateParam('price', event.target.value)}
                className="catalog-select"
                style={controlStyle}
              >
                {PRICE_RANGES.map(range => (
                  <option key={range.id} value={range.id}>
                    {language === 'vi' ? range.vi : range.en}
                  </option>
                ))}
              </select>

              <select
                aria-label={t('catalog.sort')}
                value={sort}
                onChange={event => updateParam('sort', event.target.value)}
                className="catalog-select"
                style={controlStyle}
              >
                {SORT_OPTIONS.map(option => (
                  <option key={option.id} value={option.id}>{t(option.labelKey)}</option>
                ))}
              </select>

              {hasFilters && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={resetFilters}
                  style={{ height: '38px', minHeight: '38px', padding: '0 0.85rem', fontSize: '0.82rem', borderColor: border, color: fg }}
                >
                  {t('catalog.clearFilters')}
                </button>
              )}

              <span className="catalog-count" style={{ color: muted }}>
                {loading
                  ? t('common.loading')
                  : t(visible.length === 1 ? 'catalog.itemsOne' : 'catalog.itemsMany', { count: visible.length })}
              </span>
            </div>
          </div>
        </div>

        {/* Full-width Product Grid */}
        <section className="catalog-results" aria-label={t('catalog.aria')}>
          {loading ? (
            <SectionState variant="loading" count={8} />
          ) : visible.length > 0 ? (
            <ProductGrid products={visible} />
          ) : (
            <div className="product-empty" style={{ borderColor: border, color: muted }}>
              <p style={{ marginBottom: '0.75rem' }}>{t('catalog.empty')}</p>
              <button
                type="button"
                className="btn-secondary"
                style={{ color: fg, borderColor: border }}
                onClick={resetFilters}
              >
                {t('catalog.clearFilters')}
              </button>
            </div>
          )}
        </section>
      </div>
    </PageShell>
  );
}
