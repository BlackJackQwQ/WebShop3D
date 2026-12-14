import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import PageShell from '../components/layout/PageShell';
import ProductGrid from '../components/products/ProductGrid';
import SectionState from '../components/home/SectionState';
import DataNotice from '../components/home/DataNotice';
import { SearchIcon, GridIcon, ListIcon } from '../components/icons/FlatIcons';
import useCatalogStats from '../hooks/useCatalogStats';
import { productApi } from '../api/client';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { useCategories } from '../categories/CategoryContext';
import {
  SORT_OPTIONS,
  mapApiProduct,
} from '../data/catalog';

const PRICE_RANGES = [
  { id: 'all', en: 'All prices', vi: 'Mọi mức giá', min: null, max: null },
  { id: 'under25', en: 'Under 650.000 ₫', vi: 'Dưới 650.000 ₫', min: null, max: 650000 },
  { id: '25to100', en: '650.000 – 2.600.000 ₫', vi: '650.000 – 2.600.000 ₫', min: 650000, max: 2600000 },
  { id: 'over100', en: 'Over 2.600.000 ₫', vi: 'Trên 2.600.000 ₫', min: 2600000, max: null },
];

export default function CatalogPage() {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { categories, label, nameFor, slugFor } = useCategories();
  const isDark = theme === 'dark';
  const [params, setParams] = useSearchParams();
  const [viewMode, setViewMode] = useState('grid');
  const { stats } = useCatalogStats();
  const [result, setResult] = useState({ items: [], total: 0, loading: true, error: null });
  const requestRef = useRef(0);

  useDocumentTitle(t('catalog.title'));

  const categoryParam = params.get('category') || 'All';
  const category = categoryParam === 'All' ? 'All' : nameFor(categoryParam);
  const activeSlug = categoryParam === 'All' ? 'All' : slugFor(categoryParam);
  const query = params.get('q') || '';
  const sort = params.get('sort') || 'featured';
  const priceRange = params.get('price') || 'all';
  const onlySale = params.get('sale') === '1';

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const surface = 'var(--surface)';
  const accent = 'var(--accent)';
  const activeBg = 'var(--accent-soft)';
  const activeFg = 'var(--link)';

  const saleCount = stats?.on_sale ?? 0;

  const loadResults = useCallback(() => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    const range = PRICE_RANGES.find(r => r.id === priceRange) || PRICE_RANGES[0];

    setResult(current => ({ ...current, loading: true, error: null }));
    productApi.list({
      q: query.trim(),
      category: activeSlug === 'All' ? '' : activeSlug,
      sort,
      sale: onlySale,
      minPrice: range.min,
      maxPrice: range.max,
      limit: 200,
      offset: 0,
    })
      .then((data) => {
        if (requestRef.current !== requestId) return;
        const rows = Array.isArray(data.items) ? data.items : [];
        setResult({
          items: rows.map(mapApiProduct),
          total: Number(data.total ?? rows.length),
          loading: false,
          error: null,
        });
      })
      .catch((fetchError) => {
        if (requestRef.current !== requestId) return;
        setResult({ items: [], total: 0, loading: false, error: fetchError });
      });
  }, [activeSlug, onlySale, priceRange, query, sort]);

  useEffect(() => {
    const timer = setTimeout(loadResults, 200);
    return () => clearTimeout(timer);
  }, [loadResults]);

  const visible = result.items;
  const loading = result.loading;
  const error = result.error;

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
      {!loading && error && <DataNotice error onRetry={loadResults} />}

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
              const count = item.slug === 'All' ? (stats?.products ?? result.total) : (item.product_count ?? 0);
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
                  color: onlySale ? 'var(--on-accent)' : fg,
                }}
              >
                <span>{t('catalog.onSale')}</span>
                <span className="catalog-chip__count" style={{ color: onlySale ? 'var(--on-accent)' : muted }}>
                  {saleCount}
                </span>
              </button>
            )}
          </div>

          {/* Row 2: Search + Price + Sort + Result count */}
          <div className="catalog-controls" style={{ borderTopColor: border }}>
            <div className="catalog-search-wrap" style={{ borderColor: border, backgroundColor: 'var(--bg)' }}>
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

              <div className="catalog-view-toggle" role="group" aria-label={t('catalogView.grid')}>
                <button
                  type="button"
                  className={`catalog-view-toggle__btn${viewMode === 'grid' ? ' is-active' : ''}`}
                  onClick={() => setViewMode('grid')}
                  aria-pressed={viewMode === 'grid'}
                  aria-label={t('catalogView.grid')}
                  title={t('catalogView.grid')}
                >
                  <GridIcon size={15} />
                </button>
                <button
                  type="button"
                  className={`catalog-view-toggle__btn${viewMode === 'list' ? ' is-active' : ''}`}
                  onClick={() => setViewMode('list')}
                  aria-pressed={viewMode === 'list'}
                  aria-label={t('catalogView.list')}
                  title={t('catalogView.list')}
                >
                  <ListIcon size={15} />
                </button>
              </div>

              <span className="catalog-count" style={{ color: muted }}>
                {loading
                  ? t('common.loading')
                  : t(result.total === 1 ? 'catalog.itemsOne' : 'catalog.itemsMany', { count: result.total })}
              </span>
            </div>
          </div>
        </div>

        {/* Full-width Product Grid */}
        <section className="catalog-results" aria-label={t('catalog.aria')}>
          {loading && visible.length === 0 ? (
            <SectionState variant="loading" count={8} />
          ) : visible.length > 0 ? (
            <ProductGrid products={visible} className={viewMode === 'list' ? 'product-grid--list' : ''} />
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
