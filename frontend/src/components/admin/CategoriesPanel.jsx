import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../i18n/LanguageContext';
import { useCategories } from '../../categories/CategoryContext';
import { categoryApi } from '../../api/client';

const EMPTY_FORM = { id: null, name_en: '', name_vi: '', description: '' };

export default function CategoriesPanel({
  palette,
  onNotice,
  onRefresh,
  onFocusProducts,
}) {
  const { t } = useLanguage();
  const { categories, loading, reload } = useCategories();
  const [query, setQuery] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const stats = useMemo(() => {
    const inUse = categories.filter(category => Number(category.product_count) > 0).length;
    return {
      total: categories.length,
      inUse,
      unused: categories.length - inUse,
    };
  }, [categories]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return categories;

    return categories.filter(category =>
      `${category.name_en} ${category.name_vi} ${category.slug}`
        .toLowerCase()
        .includes(needle)
    );
  }, [categories, query]);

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

  const startCreate = () => {
    setForm(EMPTY_FORM);
    setFormError('');
    setConfirmId(null);
    setFormOpen(true);
  };

  const startEdit = category => {
    setForm({
      id: category.id,
      name_en: category.name_en,
      name_vi: category.name_vi || '',
      description: category.description || '',
    });
    setFormError('');
    setConfirmId(null);
    setFormOpen(true);
  };

  const cancelForm = () => {
    setForm(EMPTY_FORM);
    setFormError('');
    setFormOpen(false);
  };

  const validate = () => {
    const nameEn = form.name_en.trim();
    if (nameEn === '' || nameEn.length > 100) return t('adminCategories.invalidNameEn');
    if (form.name_vi.trim().length > 100) return t('adminCategories.invalidNameVi');
    if (form.description.trim().length > 1000) return t('adminCategories.invalidDescription');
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
      name_en: form.name_en.trim(),
      name_vi: form.name_vi.trim(),
      description: form.description.trim(),
    };

    try {
      if (form.id) {
        await categoryApi.update({ id: form.id, ...payload });
      } else {
        await categoryApi.create(payload);
      }

      cancelForm();
      await reload();
      await onRefresh?.({ silent: true });
      onNotice?.({
        type: 'success',
        text: t(form.id ? 'adminCategories.updated' : 'adminCategories.created'),
      });
    } catch (err) {
      setFormError(err.message || t('adminCategories.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async category => {
    setDeletingId(category.id);

    try {
      await categoryApi.remove(category.id);
      setConfirmId(null);
      await reload();
      await onRefresh?.({ silent: true });
      onNotice?.({ type: 'success', text: t('adminCategories.deleted') });
    } catch (err) {
      const count = err.fields?.product_count;
      setConfirmId(null);
      onNotice?.({
        type: 'error',
        text: count
          ? t('adminCategories.deleteBlocked', { count })
          : err.message || t('adminCategories.deleteFailed'),
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section
      className="panel workspace-panel"
      style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
    >
      <div className="panel-head">
        <div>
          <h2 className="panel-title" style={{ color: palette.fg }}>
            {t('adminCategories.title')}
          </h2>
          <p className="workspace-panel-sub" style={{ color: palette.muted }}>
            {loading
              ? t('adminCategories.loading')
              : t('adminCategories.count', { count: categories.length })}
          </p>
        </div>
        <div className="admin-head-actions">
          <Link
            to="/catalog"
            className="btn-secondary workspace-panel-link"
            style={{ color: palette.fg, borderColor: palette.border }}
          >
            {t('adminCategories.viewCatalog')}
          </Link>
          <button
            type="button"
            className="btn-primary"
            onClick={formOpen && !form.id ? cancelForm : startCreate}
          >
            {formOpen && !form.id ? t('common.cancel') : t('adminCategories.newCategory')}
          </button>
        </div>
      </div>

      <div className="admin-summary">
        {[
          [t('adminCategories.summaryTotal'), stats.total],
          [t('adminCategories.summaryInUse'), stats.inUse],
          [t('adminCategories.summaryUnused'), stats.unused],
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
              {loading ? '—' : value}
            </strong>
          </div>
        ))}
      </div>

      {formOpen && (
        <div
          className="category-admin-form"
          style={{ backgroundColor: palette.insetBg, borderColor: palette.border }}
        >
          <div className="category-admin-form-head" style={{ color: palette.muted }}>
            <strong style={{ color: palette.fg }}>
              {form.id
                ? t('adminCategories.editing', { name: form.name_en })
                : t('adminCategories.createTitle')}
            </strong>
            <span>
              {form.id
                ? t('adminCategories.slugLocked')
                : t('adminCategories.slugAuto')}
            </span>
          </div>

          <div className="category-admin-grid">
            <label className="admin-field" style={{ color: palette.muted }}>
              {t('adminCategories.nameEn')}
              <input
                value={form.name_en}
                onChange={event => setForm(current => ({ ...current, name_en: event.target.value }))}
                placeholder={t('adminCategories.nameEnPlaceholder')}
                maxLength={100}
                style={inputStyle}
              />
            </label>

            <label className="admin-field" style={{ color: palette.muted }}>
              {t('adminCategories.nameVi')}
              <input
                value={form.name_vi}
                onChange={event => setForm(current => ({ ...current, name_vi: event.target.value }))}
                placeholder={t('adminCategories.nameViPlaceholder')}
                maxLength={100}
                style={inputStyle}
              />
            </label>

            <label className="admin-field category-admin-wide" style={{ color: palette.muted }}>
              {t('adminCategories.description')}
              <textarea
                value={form.description}
                onChange={event =>
                  setForm(current => ({ ...current, description: event.target.value }))
                }
                placeholder={t('adminCategories.descriptionPlaceholder')}
                maxLength={1000}
                rows={3}
                style={{ ...inputStyle, resize: 'vertical' }}
              />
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
              disabled={saving || !form.name_en.trim()}
            >
              {saving
                ? t('common.saving')
                : form.id
                  ? t('common.saveChanges')
                  : t('adminCategories.createAction')}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={cancelForm}
              style={{ color: palette.fg, borderColor: palette.border }}
            >
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}

      <div className="admin-toolbar">
        <input
          type="search"
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder={t('adminCategories.searchPlaceholder')}
          aria-label={t('adminCategories.searchPlaceholder')}
          className="admin-search"
          style={inputStyle}
        />
        {query.trim() !== '' && (
          <button
            type="button"
            className="btn-secondary admin-clear"
            onClick={() => setQuery('')}
            style={{ color: palette.fg, borderColor: palette.border }}
          >
            {t('adminProducts.clearFilters')}
          </button>
        )}
      </div>

      <div className="admin-toolbar-note" style={{ color: palette.muted }}>
        {loading
          ? t('adminCategories.loading')
          : t('adminCategories.showing', { shown: filtered.length, total: categories.length })}
      </div>

      {loading ? (
        <div className="admin-skeleton-list" aria-label={t('adminCategories.loading')}>
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="admin-skeleton-row">
              <span className="admin-skeleton" style={{ maxWidth: '55%' }} />
              <span className="admin-skeleton" style={{ maxWidth: '30%' }} />
              <span className="admin-skeleton" style={{ maxWidth: '15%' }} />
            </div>
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className="workspace-empty" style={{ color: palette.muted }}>
          {t('adminCategories.empty')}
        </div>
      ) : filtered.length === 0 ? (
        <div className="workspace-empty" style={{ color: palette.muted }}>
          {t('adminCategories.noMatch')}
        </div>
      ) : (
        <div className="category-admin-list">
          {filtered.map(category => {
            const productCount = Number(category.product_count) || 0;
            const confirming = confirmId === category.id;
            const deleting = deletingId === category.id;

            return (
              <div
                key={category.id}
                className="category-admin-row"
                style={{ borderColor: palette.border }}
              >
                <div className="category-admin-main">
                  <div className="category-admin-title">
                    <strong style={{ color: palette.fg }}>{category.name_en}</strong>
                    <span className="category-admin-slug" style={{ color: palette.muted }}>
                      /{category.slug}
                    </span>
                  </div>
                  <div className="category-admin-meta" style={{ color: palette.muted }}>
                    <span>
                      {t('adminCategories.vietnameseName')}:{' '}
                      {category.name_vi || t('adminCategories.noVietnameseName')}
                    </span>
                    {category.description && <span>{category.description}</span>}
                  </div>
                </div>

                <span
                  className="category-admin-count"
                  style={{
                    color: productCount > 0 ? palette.accent : palette.muted,
                    backgroundColor: palette.insetBg,
                    borderColor: palette.border,
                  }}
                >
                  {t(
                    productCount === 1
                      ? 'adminCategories.productCountOne'
                      : 'adminCategories.productCountMany',
                    { count: productCount }
                  )}
                </span>

                <div className="category-admin-actions">
                  <Link
                    to={`/catalog?category=${encodeURIComponent(category.slug)}`}
                    className="btn-secondary admin-action-btn"
                    style={{ color: palette.fg, borderColor: palette.border }}
                  >
                    {t('adminCategories.view')}
                  </Link>
                  <button
                    type="button"
                    className="btn-secondary admin-action-btn"
                    onClick={() => onFocusProducts?.({ category: category.name_en })}
                    style={{ color: palette.fg, borderColor: palette.border }}
                  >
                    {t('adminCategories.products')}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary admin-action-btn"
                    onClick={() => startEdit(category)}
                    style={{ color: palette.fg, borderColor: palette.border }}
                  >
                    {t('adminProducts.edit')}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary admin-action-btn category-admin-delete"
                    onClick={() => setConfirmId(confirming ? null : category.id)}
                    disabled={productCount > 0 || deleting}
                    title={
                      productCount > 0
                        ? t('adminCategories.inUseHint', { count: productCount })
                        : t('adminCategories.delete')
                    }
                    style={{ borderColor: palette.border }}
                  >
                    {t('adminCategories.delete')}
                  </button>
                </div>

                {confirming && productCount === 0 && (
                  <div
                    className="category-admin-confirm"
                    style={{ backgroundColor: palette.insetBg, borderColor: palette.border }}
                  >
                    <span style={{ color: palette.fg }}>
                      {t('adminCategories.confirmDelete', { name: category.name_en })}
                    </span>
                    <div className="category-admin-confirm-actions">
                      <button
                        type="button"
                        className="btn-primary category-admin-danger"
                        onClick={() => remove(category)}
                        disabled={deleting}
                      >
                        {deleting ? t('common.saving') : t('adminCategories.delete')}
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => setConfirmId(null)}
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
          })}
        </div>
      )}
    </section>
  );
}
