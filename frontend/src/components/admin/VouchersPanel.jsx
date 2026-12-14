import { useCallback, useEffect, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { voucherApi, productApi } from '../../api/client';
import { useCategories } from '../../categories/CategoryContext';
import { formatPrice, vndInputValue, usdFromVndInput } from '../../data/catalog';
import { voucherBadge } from '../vouchers/voucherText';

const EMPTY_FORM = {
  id: null,
  code: '',
  title: '',
  type: 'discount',
  kind: 'percent',
  scope_type: 'all',
  scope_value: '',
  value: '',
  max_discount: '',
  min_spend: '0',
  starts_at: '',
  ends_at: '',
  total_limit: '',
  per_user_limit: '1',
  is_active: true,
};

function toLocalInput(value) {
  if (!value) return '';
  const str = String(value).trim().replace(' ', 'T');
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(str) ? str.slice(0, 16) : '';
}

export default function VouchersPanel({ palette, onNotice }) {
  const { t, language } = useLanguage();
  const { categories, label: categoryLabel } = useCategories();
  const [productOptions, setProductOptions] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmId, setConfirmId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await voucherApi.adminList();
      setVouchers(Array.isArray(data?.items) ? data.items : []);
    } catch (error) {
      onNotice?.('error', error.message || t('vouchers.admin.empty'));
    } finally {
      setLoading(false);
    }
  }, [onNotice, t]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    productApi.list({ limit: 200 })
      .then((data) => setProductOptions(Array.isArray(data?.items) ? data.items : []))
      .catch(() => setProductOptions([]));
  }, []);

  const inputStyle = {
    width: '100%', minWidth: 0, padding: '0.45rem 0.6rem', borderRadius: '0.35rem',
    border: `1px solid ${palette.border}`, backgroundColor: palette.panelBg, color: palette.fg,
    fontSize: '0.85rem', fontFamily: 'inherit', boxSizing: 'border-box',
  };

  const setField = (field, value) => setForm(current => ({ ...current, [field]: value }));

  const startCreate = () => {
    setForm(EMPTY_FORM);
    setFormError('');
    setConfirmId(null);
    setFormOpen(true);
  };

  const startEdit = (voucher) => {
    setForm({
      id: voucher.id,
      code: voucher.code,
      title: voucher.title,
      type: voucher.type,
      kind: voucher.kind,
      scope_type: voucher.scope_type || 'all',
      scope_value: voucher.scope_value ?? '',
      value: voucher.kind === 'percent' ? String(voucher.value ?? '') : vndInputValue(voucher.value ?? 0),
      max_discount: voucher.max_discount === null || voucher.max_discount === undefined ? '' : vndInputValue(voucher.max_discount),
      min_spend: vndInputValue(voucher.min_spend || 0),
      starts_at: toLocalInput(voucher.starts_at),
      ends_at: toLocalInput(voucher.ends_at),
      total_limit: voucher.total_limit === null || voucher.total_limit === undefined ? '' : String(voucher.total_limit),
      per_user_limit: String(voucher.per_user_limit || 1),
      is_active: Boolean(voucher.is_active),
    });
    setFormError('');
    setConfirmId(null);
    setFormOpen(true);
  };

  const isFreeShipping = form.type === 'shipping' && form.kind === 'free';
  const isPercentDiscount = form.type === 'discount' && form.kind === 'percent';

  const save = async () => {
    if (!/^[A-Za-z0-9_-]{3,32}$/.test(form.code.trim())) return setFormError(t('vouchers.admin.code'));
    if (!form.title.trim()) return setFormError(t('vouchers.admin.titleField'));
    const value = Number(form.value || 0);
    if (!isFreeShipping && (!Number.isFinite(value) || value <= 0)) return setFormError(t('vouchers.admin.value'));
    if (isPercentDiscount && value > 90) return setFormError(t('discounts.percentBadge', { value: 90 }));
    if (form.type === 'discount' && form.scope_type !== 'all' && !String(form.scope_value).trim()) {
      return setFormError(t('vouchers.admin.scope'));
    }

    setSaving(true);
    setFormError('');
    const payload = {
      code: form.code.trim().toUpperCase(),
      title: form.title.trim(),
      type: form.type,
      kind: form.kind,
      scope_type: form.type === 'discount' ? form.scope_type : 'all',
      scope_value: form.type === 'discount' && form.scope_type !== 'all' ? String(form.scope_value).trim() : null,
      value: isFreeShipping ? 0 : (isPercentDiscount ? value : usdFromVndInput(form.value)),
      max_discount: isPercentDiscount && form.max_discount !== '' ? usdFromVndInput(form.max_discount) : null,
      min_spend: usdFromVndInput(form.min_spend || 0),
      starts_at: form.starts_at || null,
      ends_at: form.ends_at || null,
      total_limit: form.total_limit === '' ? null : Number(form.total_limit),
      per_user_limit: Number(form.per_user_limit || 1),
      is_active: form.is_active,
    };

    try {
      if (form.id) {
        await voucherApi.update({ id: form.id, ...payload });
        onNotice?.('success', t('vouchers.admin.updated'));
      } else {
        await voucherApi.create(payload);
        onNotice?.('success', t('vouchers.admin.created'));
      }
      setForm(EMPTY_FORM);
      setFormOpen(false);
      await load();
    } catch (error) {
      setFormError(error.message || t('vouchers.admin.save'));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (voucher) => {
    try {
      await voucherApi.update({ ...voucher, is_active: !voucher.is_active });
      await load();
    } catch (error) {
      onNotice?.('error', error.message);
    }
  };

  const remove = async (voucher) => {
    try {
      await voucherApi.remove(voucher.id);
      onNotice?.('success', t('vouchers.admin.removed'));
      setConfirmId(null);
      await load();
    } catch (error) {
      onNotice?.('error', error.message);
    }
  };

  return (
    <div className="discounts-panel">
      <div className="panel-head">
        <div>
          <h2 className="workspace-panel-title" style={{ color: palette.fg }}>{t('vouchers.admin.title')}</h2>
          <p className="workspace-panel-sub" style={{ color: palette.muted }}>{t('vouchers.admin.subtitle')}</p>
        </div>
        <button type="button" className="btn-primary" onClick={startCreate} style={{ backgroundColor: palette.accent, color: 'var(--on-accent)' }}>
          {t('vouchers.admin.save')}
        </button>
      </div>

      {formOpen && (
        <form
          className="panel discounts-form"
          style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
          onSubmit={(event) => { event.preventDefault(); save(); }}
        >
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('vouchers.admin.code')}</span>
            <input style={inputStyle} value={form.code} onChange={e => setField('code', e.target.value.toUpperCase())} required maxLength={32} />
          </label>
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('vouchers.admin.titleField')}</span>
            <input style={inputStyle} value={form.title} onChange={e => setField('title', e.target.value)} required />
          </label>
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('vouchers.admin.type')}</span>
            <select style={inputStyle} value={form.type} onChange={e => setField('type', e.target.value)}>
              <option value="discount">{t('vouchers.admin.discount')}</option>
              <option value="shipping">{t('vouchers.admin.shipping')}</option>
            </select>
          </label>
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('vouchers.admin.kind')}</span>
            {form.type === 'shipping' ? (
              <select style={inputStyle} value={form.kind} onChange={e => setField('kind', e.target.value)}>
                <option value="free">{t('vouchers.admin.free')}</option>
                <option value="amount">{t('vouchers.admin.shippingAmount')}</option>
              </select>
            ) : (
              <select style={inputStyle} value={form.kind} onChange={e => setField('kind', e.target.value)}>
                <option value="percent">{t('vouchers.admin.percent')}</option>
                <option value="amount">{t('vouchers.admin.amount')}</option>
              </select>
            )}
          </label>
          {form.type === 'discount' && (
            <>
              <label className="discounts-field">
                <span style={{ color: palette.muted }}>{t('vouchers.admin.scope')}</span>
                <select style={inputStyle} value={form.scope_type} onChange={e => setField('scope_type', e.target.value)}>
                  <option value="all">{t('vouchers.admin.scopeAll')}</option>
                  <option value="category">{t('vouchers.admin.scopeCategory')}</option>
                  <option value="product">{t('vouchers.admin.scopeProduct')}</option>
                </select>
              </label>
              {form.scope_type !== 'all' && (
                <label className="discounts-field">
                  <span style={{ color: palette.muted }}>{t('vouchers.admin.scope')}</span>
                  {form.scope_type === 'category' ? (
                    <select style={inputStyle} value={form.scope_value} onChange={e => setField('scope_value', e.target.value)} required>
                      <option value="" disabled>{t('vouchers.admin.scopeCategory')}</option>
                      {categories.map(category => (
                        <option key={category.id || category.slug} value={category.name_en}>
                          {categoryLabel(category.name_en)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select style={inputStyle} value={form.scope_value} onChange={e => setField('scope_value', e.target.value)} required>
                      <option value="" disabled>{t('vouchers.admin.scopeProduct')}</option>
                      {productOptions.map(product => (
                        <option key={product.id} value={product.id}>#{product.id} {product.name}</option>
                      ))}
                    </select>
                  )}
                </label>
              )}
            </>
          )}
          {!isFreeShipping && (
            <label className="discounts-field">
              <span style={{ color: palette.muted }}>{t('vouchers.admin.value')}{isPercentDiscount ? '' : ' (VNĐ)'}</span>
              <input style={inputStyle} type="number" min="0" step={isPercentDiscount ? '0.01' : '1000'} value={form.value} onChange={e => setField('value', e.target.value)} required />
            </label>
          )}
          {isPercentDiscount && (
            <label className="discounts-field">
              <span style={{ color: palette.muted }}>{t('vouchers.admin.maxDiscount')} (VNĐ)</span>
              <input style={inputStyle} type="number" min="0" step="1000" value={form.max_discount} onChange={e => setField('max_discount', e.target.value)} />
            </label>
          )}
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('vouchers.admin.minSpend')} (VNĐ)</span>
            <input style={inputStyle} type="number" min="0" step="1000" value={form.min_spend} onChange={e => setField('min_spend', e.target.value)} />
          </label>
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('vouchers.admin.startsAt')}</span>
            <input style={inputStyle} type="datetime-local" value={form.starts_at} onChange={e => setField('starts_at', e.target.value)} />
          </label>
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('vouchers.admin.endsAt')}</span>
            <input style={inputStyle} type="datetime-local" value={form.ends_at} onChange={e => setField('ends_at', e.target.value)} />
          </label>
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('vouchers.admin.totalLimit')}</span>
            <input style={inputStyle} type="number" min="1" step="1" value={form.total_limit} onChange={e => setField('total_limit', e.target.value)} />
          </label>
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('vouchers.admin.perUserLimit')}</span>
            <input style={inputStyle} type="number" min="1" step="1" value={form.per_user_limit} onChange={e => setField('per_user_limit', e.target.value)} />
          </label>
          <label className="discounts-check" style={{ color: palette.fg }}>
            <input type="checkbox" checked={form.is_active} onChange={e => setField('is_active', e.target.checked)} />
            {t('vouchers.admin.active')}
          </label>
          {formError && <p className="discounts-error" role="alert" style={{ color: 'var(--danger)' }}>{formError}</p>}
          <div className="discounts-form__actions">
            <button type="submit" className="btn-primary" disabled={saving} style={{ backgroundColor: palette.accent, color: 'var(--on-accent)' }}>
              {t('vouchers.admin.save')}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setFormOpen(false)} aria-label={t('common.cancel')} title={t('common.cancel')} style={{ borderColor: palette.border, color: palette.fg }}>
              ✕
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <p style={{ color: palette.muted }}>{t('common.loading')}</p>
      ) : vouchers.length === 0 ? (
        <p className="panel discounts-empty" style={{ color: palette.muted, backgroundColor: palette.panelBg, borderColor: palette.border }}>
          {t('vouchers.admin.empty')}
        </p>
      ) : (
        <ul className="discounts-list">
          {vouchers.map(voucher => (
            <li key={voucher.id} className="panel discounts-row" style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}>
              <span className="discounts-row__badge" style={{ backgroundColor: 'var(--accent-soft)', color: palette.accent }}>{voucherBadge(voucher, t, language)}</span>
              <span className="discounts-row__main">
                <strong style={{ color: palette.fg }}>{voucher.code} · {voucher.title}</strong>
                <span style={{ color: palette.muted }}>
                  {voucher.type === 'shipping' ? t('vouchers.shippingVoucher') : t('vouchers.discountVoucher')}
                  {Number(voucher.min_spend) > 0 ? ` · ${t('vouchers.minSpend', { value: formatPrice(voucher.min_spend, language) })}` : ''}
                  {` · ${t('vouchers.admin.claims', { count: voucher.claimed_count || 0 })}`}
                </span>
              </span>
              <span className={`discounts-row__state${voucher.is_active ? ' is-active' : ''}`}>{voucher.is_active ? t('vouchers.admin.active') : t('vouchers.admin.deactivate')}</span>
              <span className="discounts-row__actions">
                <button type="button" className="btn-secondary" onClick={() => startEdit(voucher)} style={{ borderColor: palette.border, color: palette.fg }}>{t('vouchers.admin.edit')}</button>
                <button type="button" className="btn-secondary" onClick={() => toggleActive(voucher)} style={{ borderColor: palette.border, color: palette.fg }}>
                  {voucher.is_active ? t('vouchers.admin.deactivate') : t('vouchers.admin.activate')}
                </button>
                {confirmId === voucher.id ? (
                  <button type="button" className="btn-danger" onClick={() => remove(voucher)} style={{ color: 'var(--danger)' }}>{t('vouchers.admin.delete')}</button>
                ) : (
                  <button type="button" className="btn-secondary" onClick={() => setConfirmId(voucher.id)} style={{ borderColor: palette.border, color: palette.fg }}>{t('vouchers.admin.delete')}</button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
