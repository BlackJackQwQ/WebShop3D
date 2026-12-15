import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../i18n/LanguageContext';
import { useCategories } from '../../categories/CategoryContext';
import { formatPrice, vndInputValue, usdFromVndInput } from '../../data/catalog';
import { productApi } from '../../api/client';

const EMPTY_FORM = {
  name: '',
  price: '',
  compare_at_price: '',
  stock: '100',
  category: '',
  image: '',
  description: '',
  is_featured: false,
};

const SORT_OPTIONS = [
  { id: 'newest', labelKey: 'adminProducts.sortNewest' },
  { id: 'name', labelKey: 'adminProducts.sortName' },
  { id: 'price-asc', labelKey: 'adminProducts.sortPriceAsc' },
  { id: 'price-desc', labelKey: 'adminProducts.sortPriceDesc' },
  { id: 'sales', labelKey: 'adminProducts.sortSales' },
  { id: 'rating', labelKey: 'adminProducts.sortRating' },
];

const PAGE_SIZES = [12, 24, 48];

const QUICK_FILTERS = [
  { id: 'all', labelKey: 'adminProducts.quickAll' },
  { id: 'sale', labelKey: 'adminProducts.quickOnSale' },
  { id: 'featured', labelKey: 'adminProducts.quickFeatured' },
  { id: 'uncategorised', labelKey: 'adminProducts.quickUncategorised' },
];

const isOnSale = product => Number(product.compare_at_price) > Number(product.price);

const productTime = product => {
  const time = product?.created_at
    ? new Date(String(product.created_at).replace(' ', 'T')).getTime()
    : 0;
  return Number.isFinite(time) ? time : 0;
};

const pageWindow = (current, total) => {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  const start = Math.min(Math.max(current - 2, 1), total - 4);
  return Array.from({ length: 5 }, (_, i) => start + i);
};

export default function ProductsPanel({
  palette,
  products = [],
  loading = false,
  focus = null,
  onRefresh,
  onNotice,
  onManageCategories,
}) {
  const { t, language } = useLanguage();
  const { categories, label: categoryLabel } = useCategories();
  const [editingId, setEditingId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [quick, setQuick] = useState('all');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const editorRef = useRef(null);

  useEffect(() => {
    if (!focus?.nonce) return;
    setQuery(focus.search || '');
    setCategory(focus.category || 'All');
    setQuick('all');
    setPage(1);
    setEditingId(null);
    setCreating(false);
    setForm(EMPTY_FORM);
    setFormError('');
    setDeleteId(null);
  }, [focus]);

  const stats = useMemo(() => {
    const onSale = products.filter(isOnSale).length;
    const featured = products.filter(product => Boolean(Number(product.is_featured))).length;
    const uncategorised = products.filter(product => !product.category).length;
    const usedCategories = new Set(products.map(product => product.category).filter(Boolean));
    return { onSale, featured, uncategorised, categories: usedCategories.size };
  }, [products]);

  const quickCounts = useMemo(
    () => ({
      all: products.length,
      sale: stats.onSale,
      featured: stats.featured,
      uncategorised: stats.uncategorised,
    }),
    [products.length, stats]
  );

  const categoryOptions = useMemo(() => {
    const known = new Set(categories.map(item => item.name_en));
    const options = categories.map(item => ({
      value: item.name_en,
      label: categoryLabel(item.name_en),
    }));

    products.forEach(product => {
      if (product.category && !known.has(product.category)) {
        known.add(product.category);
        options.push({
          value: product.category,
          label: categoryLabel(product.category),
        });
      }
    });

    return options;
  }, [categories, products, categoryLabel]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    let rows = products;

    if (quick === 'sale') rows = rows.filter(isOnSale);
    if (quick === 'featured') rows = rows.filter(product => Boolean(Number(product.is_featured)));
    if (quick === 'uncategorised') rows = rows.filter(product => !product.category);

    if (category !== 'All') {
      rows = rows.filter(product => product.category === category);
    }

    if (needle) {
      rows = rows.filter(product =>
        `${product.name || ''} ${product.id}`.toLowerCase().includes(needle)
      );
    }

    const sorted = [...rows];
    switch (sort) {
      case 'price-asc':
        sorted.sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
        break;
      case 'price-desc':
        sorted.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
        break;
      case 'sales':
        sorted.sort(
          (a, b) => (Number(b.sales_count) || 0) - (Number(a.sales_count) || 0)
        );
        break;
      case 'rating':
        sorted.sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
        break;
      case 'newest':
        sorted.sort((a, b) => productTime(b) - productTime(a) || b.id - a.id);
        break;
      case 'name':
      default:
        sorted.sort((a, b) =>
          String(a.name || '').localeCompare(String(b.name || ''), language)
        );
    }
    return sorted;
  }, [products, category, query, sort, quick, language]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * pageSize;
  const visible = filtered.slice(pageStart, pageStart + pageSize);
  const visibleFrom = filtered.length === 0 ? 0 : pageStart + 1;
  const visibleTo = Math.min(pageStart + pageSize, filtered.length);

  const filtersActive = query.trim() !== '' || category !== 'All' || quick !== 'all';
  const formOpen = creating || editingId !== null;

  useEffect(() => {
    if (!formOpen) return;
    editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [formOpen, editingId]);

  const clearFilters = () => {
    setQuery('');
    setCategory('All');
    setQuick('all');
    setPage(1);
  };

  const openCreate = () => {
    setCreating(true);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setDeleteId(null);
  };

  const openEdit = product => {
    setCreating(false);
    setEditingId(product.id);
    setFormError('');
    setDeleteId(null);
    setForm({
      name: product.name || '',
      price: product.price != null ? vndInputValue(product.price) : '',
      compare_at_price:
        product.compare_at_price != null ? vndInputValue(product.compare_at_price) : '',
      stock: String(product.stock ?? 100),
      category: product.category || '',
      image: product.image || '',
      description: product.description || '',
      is_featured: Boolean(Number(product.is_featured)),
    });
  };

  const closeEditor = () => {
    setCreating(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError('');
  };

  const validate = () => {
    const name = form.name.trim();
    const price = Number(form.price);

    if (!name) return t('adminProducts.invalidName');
    if (name.length > 100) return t('adminProducts.invalidName');
    if (form.price.trim() === '' || !Number.isFinite(price) || price < 0) {
      return t('adminProducts.invalidPrice');
    }
    if (form.compare_at_price.trim() !== '') {
      const compare = Number(form.compare_at_price);
      if (!Number.isFinite(compare) || compare < 0) {
        return t('adminProducts.invalidComparePrice');
      }
    }
    return '';
  };

  const save = async () => {
    const error = validate();
    if (error) {
      setFormError(error);
      return;
    }

    setFormError('');
    setSaving(true);

    const payload = {
      name: form.name.trim(),
      price: usdFromVndInput(form.price),
      stock: Math.max(0, Math.trunc(Number(form.stock || 0))),
      compare_at_price:
        form.compare_at_price.trim() === '' ? null : usdFromVndInput(form.compare_at_price),
      category: form.category,
      image: form.image.trim(),
      description: form.description.trim(),
      is_featured: form.is_featured,
    };

    try {
      if (creating) {
        await productApi.create(payload);
        setSort('newest');
        setPage(1);
      } else {
        await productApi.update({ id: editingId, ...payload });
      }

      closeEditor();
      await onRefresh?.({ silent: true });
      onNotice?.({
        type: 'success',
        text: t(creating ? 'adminProducts.created' : 'adminProducts.updated'),
      });
    } catch (err) {
      setFormError(err.message || t('adminProducts.updateFailed'));
    } finally {
      setSaving(false);
    }
  };

  const uploadImage = async event => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setFormError('');

    try {
      const data = await productApi.uploadImage(file);
      setForm(current => ({ ...current, image: data.url || '' }));
      onNotice?.({ type: 'success', text: t('adminProducts.imageUploaded') });
    } catch (err) {
      setFormError(err.message || t('adminProducts.uploadFailed'));
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const removeProduct = async product => {
    setDeleting(true);

    try {
      await productApi.remove(product.id);
      setDeleteId(null);
      if (editingId === product.id) closeEditor();
      await onRefresh?.({ silent: true });
      onNotice?.({ type: 'success', text: t('adminProducts.deleted') });
    } catch (err) {
      const count = err.fields?.order_count;
      setDeleteId(null);
      onNotice?.({
        type: 'error',
        text: count
          ? t('adminProducts.deleteBlocked', { count })
          : err.message || t('adminProducts.deleteFailed'),
      });
    } finally {
      setDeleting(false);
    }
  };

  const inputStyle = {
    width: '100%',
    minWidth: 0,
    padding: '0.45rem 0.6rem',
    borderRadius: '0.35rem',
    border: `1px solid ${palette.border}`,
    backgroundColor: palette.panelBg,
    color: palette.fg,
    fontSize: '0.85rem',
    fontFamily: 'inherit',
  };

  const preview = form.image.trim() || '/Logo.png';

  return (
    <section
      className="panel workspace-panel"
      style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
    >
      <div className="panel-head">
        <div>
          <h2 className="panel-title" style={{ color: palette.fg }}>
            {t('adminProducts.title')}
          </h2>
          <p className="workspace-panel-sub" style={{ color: palette.muted }}>
            {loading
              ? t('adminProducts.loadingCatalogue')
              : t('adminProducts.count', { count: products.length })}
          </p>
        </div>
        <div className="admin-head-actions">
          {onManageCategories && (
            <button
              type="button"
              className="btn-secondary workspace-panel-link"
              onClick={onManageCategories}
              style={{ color: palette.fg, borderColor: palette.border }}
            >
              {t('adminProducts.manageCategories')}
            </button>
          )}
          <Link
            to="/catalog"
            className="btn-secondary workspace-panel-link"
            style={{ color: palette.fg, borderColor: palette.border }}
          >
            {t('adminProducts.viewCatalog')}
          </Link>
          <button
            type="button"
            className="btn-primary"
            onClick={formOpen && creating ? closeEditor : openCreate}
          >
            {formOpen && creating ? t('common.cancel') : t('adminProducts.addProduct')}
          </button>
        </div>
      </div>

      <div className="admin-summary">
        {[
          [t('adminProducts.summaryTotal'), loading ? '—' : products.length],
          [t('adminProducts.summaryOnSale'), loading ? '—' : stats.onSale],
          [t('adminProducts.summaryFeatured'), loading ? '—' : stats.featured],
          [t('adminProducts.summaryCategories'), loading ? '—' : stats.categories],
        ].map(([label, value]) => (
          <div
            key={label}
            className="admin-summary-card"
            style={{ backgroundColor: palette.insetBg, borderColor: palette.border }}
          >
            <span className="admin-summary-label" style={{ color: palette.muted }}>
              {label}
            </span>
            <strong className="admin-summary-value" style={{ color: palette.fg }}>
              {value}
            </strong>
          </div>
        ))}
      </div>

      {formOpen && (
        <div
          ref={editorRef}
          className="admin-editor admin-editor--form"
          style={{ backgroundColor: palette.insetBg, borderColor: palette.border }}
        >
          <div className="admin-editor-head" style={{ color: palette.muted }}>
            <span>
              {creating
                ? t('adminProducts.createTitle')
                : t('adminProducts.editing', { id: editingId })}
            </span>
            {!creating && (
              <Link
                to={`/product/${editingId}`}
                className="admin-editor-link"
                style={{ color: palette.accent }}
              >
                {t('adminProducts.viewInStore')} ↗
              </Link>
            )}
          </div>

          <div className="admin-editor-grid">
            <label className="admin-field" style={{ color: palette.muted }}>
              {t('adminProducts.name')}
              <input
                value={form.name}
                onChange={event => setForm(current => ({ ...current, name: event.target.value }))}
                placeholder={t('adminProducts.name')}
                maxLength={100}
                style={inputStyle}
              />
            </label>

            <label className="admin-field" style={{ color: palette.muted }}>
              {t('adminProducts.price')} (VNĐ)
              <input
                value={form.price}
                onChange={event => setForm(current => ({ ...current, price: event.target.value }))}
                placeholder={t('adminProducts.price')}
                type="number"
                min="0"
                step="1000"
                style={inputStyle}
              />
            </label>

            <label className="admin-field" style={{ color: palette.muted }}>
              {t('adminProducts.compareAtPrice')} (VNĐ)
              <input
                value={form.compare_at_price}
                onChange={event =>
                  setForm(current => ({ ...current, compare_at_price: event.target.value }))
                }
                placeholder={t('adminProducts.compareAtPlaceholder')}
                type="number"
                min="0"
                step="1000"
                style={inputStyle}
              />
            </label>

            <label className="admin-field" style={{ color: palette.muted }}>
              {t('adminProducts.stock')}
              <input
                value={form.stock}
                onChange={event => setForm(current => ({ ...current, stock: event.target.value }))}
                type="number"
                min="0"
                step="1"
                style={inputStyle}
              />
            </label>

            <label className="admin-field" style={{ color: palette.muted }}>
              {t('adminProducts.category')}
              <select
                value={form.category}
                onChange={event =>
                  setForm(current => ({ ...current, category: event.target.value }))
                }
                style={inputStyle}
              >
                <option value="">{t('adminProducts.uncategorised')}</option>
                {categoryOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="admin-field category-admin-wide" style={{ color: palette.muted }}>
              {t('adminProducts.description')}
              <textarea
                value={form.description}
                onChange={event =>
                  setForm(current => ({ ...current, description: event.target.value }))
                }
                placeholder={t('adminProducts.descriptionPlaceholder')}
                rows={3}
                maxLength={5000}
                style={{ ...inputStyle, resize: 'vertical' }}
              />
            </label>

            <div className="admin-field category-admin-wide">
              <span className="admin-field-label" style={{ color: palette.muted }}>
                {t('adminProducts.image')}
              </span>
              <div className="admin-image-field">
                <img
                  src={preview}
                  alt=""
                  className="admin-image-preview"
                  style={{ borderColor: palette.border, backgroundColor: palette.panelBg }}
                  onError={event => {
                    if (event.currentTarget.src.endsWith('/Logo.png')) return;
                    event.currentTarget.src = '/Logo.png';
                  }}
                />
                <div className="admin-image-controls">
                  <input
                    value={form.image}
                    onChange={event =>
                      setForm(current => ({ ...current, image: event.target.value }))
                    }
                    placeholder={t('adminProducts.imageUrlPlaceholder')}
                    style={inputStyle}
                  />
                  <div className="admin-image-actions">
                    <label
                      className="btn-secondary admin-upload-btn"
                      style={{ color: palette.fg, borderColor: palette.border }}
                    >
                      {uploading ? t('common.saving') : t('adminProducts.uploadImage')}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={uploadImage}
                        disabled={uploading}
                        hidden
                      />
                    </label>
                    {form.image && (
                      <button
                        type="button"
                        className="btn-secondary admin-action-btn"
                        onClick={() => setForm(current => ({ ...current, image: '' }))}
                        style={{ color: palette.fg, borderColor: palette.border }}
                      >
                        {t('adminProducts.removeImage')}
                      </button>
                    )}
                  </div>
                  <span className="admin-field-hint" style={{ color: palette.muted }}>
                    {t('adminProducts.imageHint')}
                  </span>
                </div>
              </div>
            </div>

            <label className="admin-check admin-field" style={{ color: palette.muted }}>
              <input
                type="checkbox"
                checked={form.is_featured}
                onChange={event =>
                  setForm(current => ({ ...current, is_featured: event.target.checked }))
                }
              />
              <span>{t('adminProducts.featuredLabel')}</span>
            </label>
          </div>

          {formError && (
            <p className="admin-editor-error" role="alert">
              {formError}
            </p>
          )}

          <div className="admin-editor-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={save}
              disabled={saving || !form.name.trim()}
            >
              {saving
                ? t('common.saving')
                : creating
                  ? t('adminProducts.createAction')
                  : t('common.saveChanges')}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={closeEditor}
              style={{ color: palette.fg, borderColor: palette.border }}
            >
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}

      <div
        className="admin-quickfilters"
        role="group"
        aria-label={t('adminProducts.quickFilterAria')}
      >
        {QUICK_FILTERS.map(option => {
          const active = quick === option.id;
          return (
            <button
              key={option.id}
              type="button"
              className={`admin-quickfilter${active ? ' is-active' : ''}`}
              onClick={() => {
                setQuick(option.id);
                setPage(1);
              }}
              aria-pressed={active}
              style={{
                color: active ? palette.accent : palette.muted,
                backgroundColor: active
                  ? palette.isDark
                    ? 'rgba(56, 189, 248, 0.16)'
                    : 'rgba(14, 165, 233, 0.12)'
                  : 'transparent',
                borderColor: active ? palette.accent : palette.border,
              }}
            >
              {t(option.labelKey)}
              <span className="admin-quickfilter-count" style={{ color: palette.muted }}>
                {loading ? '—' : quickCounts[option.id]}
              </span>
            </button>
          );
        })}
      </div>

      <div className="admin-toolbar">
        <input
          type="search"
          value={query}
          onChange={event => {
            setQuery(event.target.value);
            setPage(1);
          }}
          placeholder={t('adminProducts.searchPlaceholder')}
          aria-label={t('adminProducts.searchPlaceholder')}
          className="admin-search"
          style={inputStyle}
        />
        <select
          value={category}
          onChange={event => {
            setCategory(event.target.value);
            setPage(1);
          }}
          aria-label={t('adminProducts.filterCategory')}
          style={inputStyle}
        >
          <option value="All">{t('adminProducts.allCategories')}</option>
          {categoryOptions.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={event => {
            setSort(event.target.value);
            setPage(1);
          }}
          aria-label={t('adminProducts.sortLabel')}
          style={inputStyle}
        >
          {SORT_OPTIONS.map(option => (
            <option key={option.id} value={option.id}>
              {t(option.labelKey)}
            </option>
          ))}
        </select>
        {filtersActive && (
          <button
            type="button"
            className="btn-secondary admin-clear"
            onClick={clearFilters}
            style={{ color: palette.fg, borderColor: palette.border }}
          >
            {t('adminProducts.clearFilters')}
          </button>
        )}
      </div>

      <div className="admin-toolbar-note" style={{ color: palette.muted }}>
        {loading
          ? t('adminProducts.loadingProducts')
          : filtered.length === 0
            ? t('adminProducts.showing', { shown: 0, total: products.length })
            : t('adminProducts.showingRange', {
                from: visibleFrom,
                to: visibleTo,
                total: filtered.length,
              })}
      </div>

      <div className="admin-table">
        <div className="admin-table-head" style={{ color: palette.muted, borderColor: palette.border }}>
          <span>{t('adminProducts.product')}</span>
          <span>{t('adminProducts.category')}</span>
          <span>{t('adminProducts.price')}</span>
          <span>{t('adminProducts.sales')}</span>
          <span style={{ textAlign: 'right' }}>{t('adminProducts.actions')}</span>
        </div>

        {loading ? (
          <div className="admin-skeleton-list" aria-label={t('adminProducts.loadingProducts')}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="admin-skeleton-row">
                <span className="admin-skeleton admin-skeleton--thumb" />
                <span className="admin-skeleton" style={{ maxWidth: '55%' }} />
                <span className="admin-skeleton" style={{ maxWidth: '70%' }} />
                <span className="admin-skeleton" style={{ maxWidth: '45%' }} />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="workspace-empty" style={{ color: palette.muted }}>
            {t('adminProducts.empty')}
            <button type="button" className="admin-empty-reset" onClick={openCreate}>
              {t('adminProducts.addProduct')}
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="workspace-empty" style={{ color: palette.muted }}>
            {t('adminProducts.noMatch')}
            {filtersActive && (
              <button type="button" className="admin-empty-reset" onClick={clearFilters}>
                {t('adminProducts.clearFilters')}
              </button>
            )}
          </div>
        ) : (
          visible.map(product => {
            const compare = Number(product.compare_at_price);
            const price = Number(product.price) || 0;
            const discount = compare > price ? Math.round((1 - price / compare) * 100) : 0;
            const featured = Boolean(Number(product.is_featured));
            const storefrontLink = `/product/${product.id}`;
            const confirmingDelete = deleteId === product.id;

            return (
              <div key={product.id} className="admin-row-wrap">
                <div className="admin-row" style={{ borderColor: palette.border }}>
                  <div className="admin-product">
                    <img
                      src={product.image || '/Logo.png'}
                      alt=""
                      className="admin-thumb"
                      style={{ borderColor: palette.border }}
                      onError={event => {
                        if (event.currentTarget.src.endsWith('/Logo.png')) return;
                        event.currentTarget.src = '/Logo.png';
                      }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <Link
                        to={storefrontLink}
                        className="admin-product-name admin-product-link"
                        style={{ color: palette.fg }}
                        title={t('adminProducts.viewStorefront')}
                      >
                        {product.name}
                      </Link>
                      <div className="admin-product-badges">
                        <span className="admin-product-id" style={{ color: palette.muted }}>
                          #{product.id}
                        </span>
                        {featured && (
                          <span
                            className="admin-badge"
                            style={{
                              color: 'var(--warning)',
                              backgroundColor: 'var(--warning-soft)',
                            }}
                          >
                            ★ {t('adminProducts.featuredTag')}
                          </span>
                        )}
                        {discount > 0 && (
                          <span
                            className="admin-badge"
                            style={{
                              color: 'var(--success)',
                              backgroundColor: 'var(--success-soft)',
                            }}
                          >
                            {t('adminProducts.saleTag', { percent: discount })}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span className="admin-cell admin-cat" style={{ color: palette.muted }}>
                    {product.category ? categoryLabel(product.category) : '—'}
                  </span>

                  <span className="admin-cell admin-price" style={{ color: palette.accent }}>
                    {formatPrice(price, language)}
                    {discount > 0 && (
                      <s className="admin-compare" style={{ color: palette.muted }}>
                        {formatPrice(compare, language)}
                      </s>
                    )}
                  </span>

                  <span className="admin-cell admin-sales" style={{ color: palette.muted }}>
                    {(Number(product.sales_count) || 0).toLocaleString(
                      language === 'vi' ? 'vi-VN' : 'en-US'
                    )}
                  </span>

                  <div className="admin-cell admin-actions">
                    <Link
                      to={storefrontLink}
                      className="btn-secondary admin-action-btn admin-action-link"
                      style={{ color: palette.fg, borderColor: palette.border }}
                      aria-label={`${t('adminProducts.viewStorefront')}: ${product.name}`}
                    >
                      {t('adminProducts.view')}
                    </Link>
                    <button
                      type="button"
                      className="btn-secondary admin-action-btn"
                      onClick={() => (editingId === product.id ? closeEditor() : openEdit(product))}
                      style={{ color: palette.fg, borderColor: palette.border }}
                    >
                      {editingId === product.id ? t('adminProducts.close') : t('adminProducts.edit')}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary admin-action-btn category-admin-delete"
                      onClick={() => setDeleteId(confirmingDelete ? null : product.id)}
                      style={{ borderColor: palette.border }}
                    >
                      {t('adminProducts.delete')}
                    </button>
                  </div>
                </div>

                {confirmingDelete && (
                  <div
                    className="admin-delete-confirm"
                    style={{ backgroundColor: palette.insetBg, borderColor: palette.border }}
                  >
                    <span style={{ color: palette.fg }}>
                      {t('adminProducts.confirmDelete', { name: product.name })}
                    </span>
                    <div className="category-admin-confirm-actions">
                      <button
                        type="button"
                        className="btn-primary category-admin-danger"
                        onClick={() => removeProduct(product)}
                        disabled={deleting}
                      >
                        {deleting ? t('common.saving') : t('adminProducts.delete')}
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => setDeleteId(null)}
                        disabled={deleting}
                        style={{ color: palette.fg, borderColor: palette.border }}
                      >
                        {t('common.cancel')}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {!loading && filtered.length > 0 && (
        <div className="admin-pagination" style={{ color: palette.muted }}>
          <label className="admin-page-size">
            {t('adminProducts.pageSize')}
            <select
              value={pageSize}
              onChange={event => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}
              aria-label={t('adminProducts.pageSizeAria')}
              style={{ ...inputStyle, width: 'auto' }}
            >
              {PAGE_SIZES.map(size => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>

          <div className="admin-page-controls">
            <button
              type="button"
              className="btn-secondary admin-page-btn"
              onClick={() => setPage(currentPage - 1)}
              disabled={currentPage <= 1}
              style={{ color: palette.fg, borderColor: palette.border }}
            >
              ‹ {t('adminProducts.prevPage')}
            </button>

            <div className="admin-page-numbers" role="group" aria-label={t('adminProducts.paginationAria')}>
              {pageWindow(currentPage, pageCount).map(number => {
                const active = number === currentPage;
                return (
                  <button
                    key={number}
                    type="button"
                    className={`admin-page-number${active ? ' is-active' : ''}`}
                    onClick={() => setPage(number)}
                    aria-current={active ? 'page' : undefined}
                    style={{
                      color: active ? palette.accent : palette.fg,
                      backgroundColor: active
                        ? palette.isDark
                          ? 'rgba(56, 189, 248, 0.16)'
                          : 'rgba(14, 165, 233, 0.12)'
                        : 'transparent',
                      borderColor: active ? palette.accent : palette.border,
                    }}
                  >
                    {number}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="btn-secondary admin-page-btn"
              onClick={() => setPage(currentPage + 1)}
              disabled={currentPage >= pageCount}
              style={{ color: palette.fg, borderColor: palette.border }}
            >
              {t('adminProducts.nextPage')} ›
            </button>

            <span className="admin-page-status">
              {t('adminProducts.pageStatus', { page: currentPage, pages: pageCount })}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
