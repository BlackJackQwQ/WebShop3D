import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatPrice } from '../../data/catalog';
import { productApi } from '../../api/client';

const EMPTY_EDIT = { name: '', price: '', category: '', image: '' };

export default function ProductsPanel({
  palette,
  products = [],
  loading = false,
  onRefresh,
  onNotice,
}) {
  const { t, categoryLabel } = useLanguage();
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_EDIT);
  const [saving, setSaving] = useState(false);

  const openEdit = (product) => {
    setEditingId(product.id);
    setEditForm({
      name: product.name,
      price: String(product.price ?? ''),
      category: product.category || '',
      image: product.image || '',
    });
  };

  const closeEdit = () => {
    setEditingId(null);
    setEditForm(EMPTY_EDIT);
  };

  const saveEdit = async () => {
    setSaving(true);
    try {
      await productApi.update({
        id: editingId,
        name: editForm.name,
        price: parseFloat(editForm.price) || 0,
        category: editForm.category,
        image: editForm.image,
      });
      closeEdit();
      await onRefresh?.({ silent: true });
      onNotice?.({ type: 'success', text: t('adminProducts.updated') });
    } catch (err) {
      onNotice?.({ type: 'error', text: err.message || t('adminProducts.updateFailed') });
    } finally {
      setSaving(false);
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
        <Link
          to="/catalog"
          className="btn-secondary workspace-panel-link"
          style={{ color: palette.fg, borderColor: palette.border }}
        >
          {t('adminProducts.viewCatalog')}
        </Link>
      </div>

      <div className="admin-table">
        <div className="admin-table-head" style={{ color: palette.muted, borderColor: palette.border }}>
          <span>{t('adminProducts.product')}</span>
          <span>{t('adminProducts.category')}</span>
          <span>{t('adminProducts.price')}</span>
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
          </div>
        ) : (
          products.map(product => (
            <div key={product.id} className="admin-row-wrap">
              <div className="admin-row" style={{ borderColor: palette.border }}>
                <div className="admin-product">
                  <img
                    src={product.image || '/Logo.png'}
                    alt=""
                    className="admin-thumb"
                    style={{ borderColor: palette.border }}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div className="admin-product-name" style={{ color: palette.fg }}>
                      {product.name}
                    </div>
                    <div className="admin-product-id" style={{ color: palette.muted }}>
                      #{product.id}
                    </div>
                  </div>
                </div>

                <span
                  className="admin-cell admin-cat"
                  style={{ color: palette.muted, textTransform: 'capitalize' }}
                >
                  {product.category ? categoryLabel(product.category) : '—'}
                </span>

                <span className="admin-cell admin-price" style={{ color: palette.accent }}>
                  {formatPrice(product.price)}
                </span>

                <div className="admin-cell admin-actions">
                  <button
                    type="button"
                    className="btn-secondary admin-action-btn"
                    onClick={() => (editingId === product.id ? closeEdit() : openEdit(product))}
                    style={{ color: palette.fg, borderColor: palette.border }}
                  >
                    {editingId === product.id ? t('adminProducts.close') : t('adminProducts.edit')}
                  </button>
                </div>
              </div>

              {editingId === product.id && (
                <div
                  className="admin-editor"
                  style={{ backgroundColor: palette.insetBg, borderColor: palette.border }}
                >
                  <label className="admin-field" style={{ color: palette.muted }}>
                    {t('adminProducts.name')}
                    <input
                      value={editForm.name}
                      onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))}
                      placeholder={t('adminProducts.name')}
                      style={inputStyle}
                    />
                  </label>
                  <label className="admin-field" style={{ color: palette.muted }}>
                    {t('adminProducts.price')}
                    <input
                      value={editForm.price}
                      onChange={e => setEditForm(f => ({ ...f, price: e.target.value }))}
                      placeholder={t('adminProducts.price')}
                      type="number"
                      step="0.01"
                      style={inputStyle}
                    />
                  </label>
                  <label className="admin-field" style={{ color: palette.muted }}>
                    {t('adminProducts.category')}
                    <input
                      value={editForm.category}
                      onChange={e => setEditForm(f => ({ ...f, category: e.target.value }))}
                      placeholder={t('adminProducts.category')}
                      style={inputStyle}
                    />
                  </label>
                  <label className="admin-field" style={{ color: palette.muted }}>
                    {t('adminProducts.imageUrl')}
                    <input
                      value={editForm.image}
                      onChange={e => setEditForm(f => ({ ...f, image: e.target.value }))}
                      placeholder={t('adminProducts.imageUrl')}
                      style={inputStyle}
                    />
                  </label>
                  <div className="admin-editor-actions">
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={saveEdit}
                      disabled={saving}
                    >
                      {saving ? t('common.saving') : t('common.saveChanges')}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={closeEdit}
                      style={{ color: palette.fg, borderColor: palette.border }}
                    >
                      {t('common.cancel')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
