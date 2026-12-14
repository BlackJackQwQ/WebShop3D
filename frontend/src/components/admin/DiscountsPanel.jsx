import { useCallback, useEffect, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { discountApi, productApi } from '../../api/client';
import { useCategories } from '../../categories/CategoryContext';
import { formatPrice, vndInputValue, usdFromVndInput } from '../../data/catalog';

const EMPTY_FORM = {
  id: null,
  name: '',
  type: 'percent',
  scope_type: 'all',
  scope_value: '',
  value: '',
  max_discount: '',
  min_subtotal: '0',
  starts_at: '',
  ends_at: '',
  is_active: true,
};

function toLocalInput(value) {
  if (!value) return '';
  // Stored times are naive wall-clock; show them back unchanged.
  const str = String(value).trim().replace(' ', 'T');
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(str) ? str.slice(0, 16) : '';
}

export default function DiscountsPanel({ palette, onNotice }) {
  const { t, language } = useLanguage();
  const { categories, label: categoryLabel } = useCategories();
  const [productOptions, setProductOptions] = useState([]);
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmId, setConfirmId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await discountApi.adminList();
      setRules(Array.isArray(data?.items) ? data.items : []);
    } catch (error) {
      onNotice?.('error', error.message || t('discounts.empty'));
    } finally {
      setLoading(false);
    }
  }, [onNotice, t]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    productApi.list({ limit: 200 })
      .then((data) => setProductOptions(Array.isArray(data?.items) ? data.items : []))
      .catch(() => setProductOptions([]));
  }, []);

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
    boxSizing: 'border-box',
  };

  const setField = (field, value) => setForm(current => ({ ...current, [field]: value }));

  const startCreate = () => {
    setForm(EMPTY_FORM);
    setFormError('');
    setConfirmId(null);
    setFormOpen(true);
  };

  const startEdit = (rule) => {
    setForm({
      id: rule.id,
      name: rule.name,
      type: rule.type,
      scope_type: rule.scope_type,
      scope_value: rule.scope_value ?? '',
      value: rule.type === 'percent' ? String(rule.value) : vndInputValue(rule.value),
      max_discount: rule.max_discount === null || rule.max_discount === undefined ? '' : vndInputValue(rule.max_discount),
      min_subtotal: vndInputValue(rule.min_subtotal),
      starts_at: toLocalInput(rule.starts_at),
      ends_at: toLocalInput(rule.ends_at),
      is_active: Boolean(rule.is_active),
    });
    setFormError('');
    setConfirmId(null);
    setFormOpen(true);
  };

  const save = async () => {
    const value = Number(form.value);
    if (!form.name.trim()) return setFormError(t('discounts.name'));
    if (!Number.isFinite(value) || value <= 0) return setFormError(t('discounts.value'));
    if (form.type === 'percent' && value > 90) return setFormError(t('discounts.percentBadge', { value: 90 }));
    if (form.scope_type !== 'all' && !String(form.scope_value).trim()) return setFormError(t('discounts.scopeValue'));

    setSaving(true);
    setFormError('');
    const payload = {
      name: form.name.trim(),
      type: form.type,
      scope_type: form.scope_type,
      scope_value: form.scope_type === 'all' ? null : String(form.scope_value).trim(),
      value: form.type === 'percent' ? value : usdFromVndInput(form.value),
      max_discount: form.type === 'percent' && form.max_discount !== '' ? usdFromVndInput(form.max_discount) : null,
      min_subtotal: usdFromVndInput(form.min_subtotal || 0),
      starts_at: form.starts_at || null,
      ends_at: form.ends_at || null,
      is_active: form.is_active,
    };

    try {
      if (form.id) {
        await discountApi.update({ id: form.id, ...payload });
        onNotice?.('success', t('discounts.updated'));
      } else {
        await discountApi.create(payload);
        onNotice?.('success', t('discounts.created'));
      }
      setForm(EMPTY_FORM);
      setFormOpen(false);
      await load();
    } catch (error) {
      setFormError(error.message || t('discounts.save'));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (rule) => {
    try {
      await discountApi.update({ ...rule, is_active: !rule.is_active, scope_value: rule.scope_value });
      await load();
    } catch (error) {
      onNotice?.('error', error.message);
    }
  };

  const remove = async (rule) => {
    try {
      await discountApi.remove(rule.id);
      onNotice?.('success', t('discounts.removed'));
      setConfirmId(null);
      await load();
    } catch (error) {
      onNotice?.('error', error.message);
    }
  };

  const badgeFor = (rule) => (rule.type === 'percent'
    ? t('discounts.percentBadge', { value: rule.value })
    : t('discounts.amountBadge', { value: formatPrice(rule.value, language) }));

  return (
    <div className="discounts-panel">
      <div className="panel-head">
        <div>
          <h2 className="workspace-panel-title" style={{ color: palette.fg }}>{t('discounts.title')}</h2>
          <p className="workspace-panel-sub" style={{ color: palette.muted }}>{t('discounts.subtitle')}</p>
        </div>
        <button type="button" className="btn-primary" onClick={startCreate} style={{ backgroundColor: palette.accent, color: 'var(--on-accent)' }}>
          {t('discounts.save')}
        </button>
      </div>

      {formOpen && (
        <form
          className="panel discounts-form"
          style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
          onSubmit={(event) => { event.preventDefault(); save(); }}
        >
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('discounts.name')}</span>
            <input style={inputStyle} value={form.name} onChange={e => setField('name', e.target.value)} required />
          </label>
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('discounts.type')}</span>
            <select style={inputStyle} value={form.type} onChange={e => setField('type', e.target.value)}>
              <option value="percent">{t('discounts.percent')}</option>
              <option value="amount">{t('discounts.amount')}</option>
            </select>
          </label>
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('discounts.scope')}</span>
            <select style={inputStyle} value={form.scope_type} onChange={e => setField('scope_type', e.target.value)}>
              <option value="all">{t('discounts.scopeAll')}</option>
              <option value="category">{t('discounts.scopeCategory')}</option>
              <option value="product">{t('discounts.scopeProduct')}</option>
            </select>
          </label>
          {form.scope_type !== 'all' && (
            <label className="discounts-field">
              <span style={{ color: palette.muted }}>{t('discounts.scopeValue')}</span>
              {form.scope_type === 'category' ? (
                <select style={inputStyle} value={form.scope_value} onChange={e => setField('scope_value', e.target.value)} required>
                  <option value="" disabled>{t('discounts.scopeCategory')}</option>
                  {categories.map(category => (
                    <option key={category.id || category.slug} value={category.name_en}>
                      {categoryLabel(category.name_en)}
                    </option>
                  ))}
                </select>
              ) : (
                <select style={inputStyle} value={form.scope_value} onChange={e => setField('scope_value', e.target.value)} required>
                  <option value="" disabled>{t('discounts.scopeProduct')}</option>
                  {productOptions.map(product => (
                    <option key={product.id} value={product.id}>
                      #{product.id} {product.name}
                    </option>
                  ))}
                </select>
              )}
            </label>
          )}
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('discounts.value')}{form.type === 'amount' ? ' (VNĐ)' : ''}</span>
            <input style={inputStyle} type="number" min="0" step={form.type === 'percent' ? '0.01' : '1000'} value={form.value} onChange={e => setField('value', e.target.value)} required />
          </label>
          {form.type === 'percent' && (
            <label className="discounts-field">
              <span style={{ color: palette.muted }}>{t('discounts.maxDiscount')} (VNĐ)</span>
              <input style={inputStyle} type="number" min="0" step="1000" value={form.max_discount} onChange={e => setField('max_discount', e.target.value)} />
            </label>
          )}
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('discounts.minSubtotal')} (VNĐ)</span>
            <input style={inputStyle} type="number" min="0" step="1000" value={form.min_subtotal} onChange={e => setField('min_subtotal', e.target.value)} />
          </label>
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('discounts.startsAt')}</span>
            <input style={inputStyle} type="datetime-local" value={form.starts_at} onChange={e => setField('starts_at', e.target.value)} />
          </label>
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('discounts.endsAt')}</span>
            <input style={inputStyle} type="datetime-local" value={form.ends_at} onChange={e => setField('ends_at', e.target.value)} />
          </label>
          <label className="discounts-check" style={{ color: palette.fg }}>
            <input type="checkbox" checked={form.is_active} onChange={e => setField('is_active', e.target.checked)} />
            {t('discounts.active')}
          </label>
          {formError && <p className="discounts-error" role="alert" style={{ color: 'var(--danger)' }}>{formError}</p>}
          <div className="discounts-form__actions">
            <button type="submit" className="btn-primary" disabled={saving} style={{ backgroundColor: palette.accent, color: 'var(--on-accent)' }}>
              {t('discounts.save')}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setFormOpen(false)} aria-label={t('common.cancel')} title={t('common.cancel')} style={{ borderColor: palette.border, color: palette.fg }}>
              ✕
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p style={{ color: palette.muted }}>{t('common.loading')}</p>
      ) : rules.length === 0 ? (
        <p className="panel discounts-empty" style={{ color: palette.muted, backgroundColor: palette.panelBg, borderColor: palette.border }}>
          {t('discounts.empty')}
        </p>
      ) : (
        <ul className="discounts-list">
          {rules.map(rule => (
            <li key={rule.id} className="panel discounts-row" style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}>
              <span className="discounts-row__badge" style={{ backgroundColor: 'var(--accent-soft)', color: palette.accent }}>{badgeFor(rule)}</span>
              <span className="discounts-row__main">
                <strong style={{ color: palette.fg }}>{rule.name}</strong>
                <span style={{ color: palette.muted }}>
                  {rule.scope_type === 'all' ? t('discounts.scopeAll') : `${rule.scope_type}: ${rule.scope_value}`}
                  {Number(rule.min_subtotal) > 0 ? ` · ${t('discounts.minSubtotal')} ${formatPrice(rule.min_subtotal, language)}` : ''}
                </span>
              </span>
              <span className={`discounts-row__state${rule.is_active ? ' is-active' : ''}`}>{rule.is_active ? t('discounts.active') : t('discounts.deactivate')}</span>
              <span className="discounts-row__actions">
                <button type="button" className="btn-secondary" onClick={() => startEdit(rule)} style={{ borderColor: palette.border, color: palette.fg }}>{t('discounts.edit')}</button>
                <button type="button" className="btn-secondary" onClick={() => toggleActive(rule)} style={{ borderColor: palette.border, color: palette.fg }}>
                  {rule.is_active ? t('discounts.deactivate') : t('discounts.activate')}
                </button>
                {confirmId === rule.id ? (
                  <button type="button" className="btn-danger" onClick={() => remove(rule)} style={{ color: 'var(--danger)' }}>{t('discounts.delete')}</button>
                ) : (
                  <button type="button" className="btn-secondary" onClick={() => setConfirmId(rule.id)} style={{ borderColor: palette.border, color: palette.fg }}>{t('discounts.delete')}</button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
