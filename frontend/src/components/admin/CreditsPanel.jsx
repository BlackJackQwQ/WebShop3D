import { useCallback, useEffect, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { creditsApi, voucherApi, productApi } from '../../api/client';
import { formatPrice } from '../../data/catalog';

const EMPTY_FORM = {
  id: null,
  title: '',
  kind: 'voucher',
  credit_cost: '',
  voucher_id: '',
  product_id: '',
  min_tier: 'bronze',
  is_active: true,
};

export default function CreditsPanel({ palette, onNotice }) {
  const { t, language } = useLanguage();
  const [rewards, setRewards] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const [adjust, setAdjust] = useState({ account_id: '', amount: '', note: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [rewardData, accountData] = await Promise.all([
        creditsApi.adminRewards().catch(() => ({ items: [] })),
        creditsApi.adminList().catch(() => ({ items: [] })),
      ]);
      setRewards(Array.isArray(rewardData?.items) ? rewardData.items : []);
      setAccounts(Array.isArray(accountData?.items) ? accountData.items : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    voucherApi.adminList()
      .then((data) => setVouchers(Array.isArray(data?.items) ? data.items : []))
      .catch(() => setVouchers([]));
    productApi.list({ limit: 200 })
      .then((data) => setProducts(Array.isArray(data?.items) ? data.items : []))
      .catch(() => setProducts([]));
  }, []);

  const inputStyle = {
    width: '100%', minWidth: 0, padding: '0.45rem 0.6rem', borderRadius: '0.35rem',
    border: `1px solid ${palette.border}`, backgroundColor: palette.panelBg, color: palette.fg,
    fontSize: '0.85rem', fontFamily: 'inherit', boxSizing: 'border-box',
  };

  const setField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const startCreate = () => {
    setForm(EMPTY_FORM);
    setFormError('');
    setConfirmId(null);
    setFormOpen(true);
  };

  const startEdit = (reward) => {
    setForm({
      id: reward.id,
      title: reward.title,
      kind: reward.kind,
      credit_cost: String(reward.credit_cost),
      voucher_id: reward.voucher_id ? String(reward.voucher_id) : '',
      product_id: reward.product_id ? String(reward.product_id) : '',
      min_tier: reward.min_tier || 'bronze',
      is_active: Boolean(reward.is_active),
    });
    setFormError('');
    setConfirmId(null);
    setFormOpen(true);
  };

  const save = async () => {
    if (!form.title.trim()) return setFormError(t('credits.admin.rewardTitle'));
    const cost = Math.trunc(Number(form.credit_cost));
    if (!Number.isFinite(cost) || cost < 1) return setFormError(t('credits.admin.creditCost'));
    if (form.kind === 'voucher' && !form.voucher_id) return setFormError(t('credits.admin.voucherPick'));
    if (form.kind === 'freebie' && !form.product_id) return setFormError(t('credits.admin.productPick'));
    setSaving(true);
    setFormError('');
    const payload = {
      title: form.title.trim(),
      kind: form.kind,
      credit_cost: cost,
      voucher_id: form.kind === 'voucher' ? Number(form.voucher_id) : null,
      product_id: form.kind === 'freebie' ? Number(form.product_id) : null,
      min_tier: form.min_tier || 'bronze',
      is_active: form.is_active,
    };
    try {
      if (form.id) {
        await creditsApi.updateReward({ id: form.id, ...payload });
        onNotice?.('success', t('credits.admin.updated'));
      } else {
        await creditsApi.createReward(payload);
        onNotice?.('success', t('credits.admin.created'));
      }
      setForm(EMPTY_FORM);
      setFormOpen(false);
      await load();
    } catch (error) {
      setFormError(error.message || t('credits.admin.save'));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (reward) => {
    try {
      await creditsApi.updateReward({ ...reward, is_active: !reward.is_active });
      await load();
    } catch (error) {
      onNotice?.('error', error.message);
    }
  };

  const remove = async (reward) => {
    try {
      await creditsApi.removeReward(reward.id);
      onNotice?.('success', t('credits.admin.removed'));
      setConfirmId(null);
      await load();
    } catch (error) {
      onNotice?.('error', error.message);
    }
  };

  const applyAdjust = async (event) => {
    event.preventDefault();
    const amount = Math.trunc(Number(adjust.amount));
    if (!adjust.account_id || !amount) return;
    try {
      await creditsApi.adjust({
        account_id: Number(adjust.account_id),
        amount,
        note: adjust.note.trim() || undefined,
      });
      onNotice?.('success', t('credits.admin.adjusted'));
      setAdjust({ account_id: adjust.account_id, amount: '', note: '' });
      await load();
    } catch (error) {
      onNotice?.('error', error.message);
    }
  };

  if (loading) return <p style={{ color: palette.muted }}>{t('common.loading')}</p>;

  return (
    <div className="discounts-panel">
      <div className="panel-head">
        <div>
          <h2 className="workspace-panel-title" style={{ color: palette.fg }}>{t('credits.admin.title')}</h2>
          <p className="workspace-panel-sub" style={{ color: palette.muted }}>{t('credits.admin.subtitle')}</p>
        </div>
        <button type="button" className="btn-primary" onClick={startCreate} style={{ backgroundColor: palette.accent, color: 'var(--on-accent)' }}>
          {t('credits.admin.save')}
        </button>
      </div>

      {formOpen && (
        <form
          className="panel discounts-form"
          style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
          onSubmit={(event) => { event.preventDefault(); save(); }}
        >
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('credits.admin.rewardTitle')}</span>
            <input style={inputStyle} value={form.title} onChange={(e) => setField('title', e.target.value)} required />
          </label>
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('credits.admin.kind')}</span>
            <select style={inputStyle} value={form.kind} onChange={(e) => setField('kind', e.target.value)}>
              <option value="voucher">{t('credits.admin.voucher')}</option>
              <option value="freebie">{t('credits.admin.freebie')}</option>
            </select>
          </label>
          {form.kind === 'voucher' ? (
            <label className="discounts-field">
              <span style={{ color: palette.muted }}>{t('credits.admin.voucherPick')}</span>
              <select style={inputStyle} value={form.voucher_id} onChange={(e) => setField('voucher_id', e.target.value)} required>
                <option value="" disabled>—</option>
                {vouchers.map((voucher) => (
                  <option key={voucher.id} value={voucher.id}>{voucher.code} · {voucher.title}</option>
                ))}
              </select>
            </label>
          ) : (
            <label className="discounts-field">
              <span style={{ color: palette.muted }}>{t('credits.admin.productPick')}</span>
              <select style={inputStyle} value={form.product_id} onChange={(e) => setField('product_id', e.target.value)} required>
                <option value="" disabled>—</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>#{product.id} {product.name} · {formatPrice(product.price, language)}</option>
                ))}
              </select>
            </label>
          )}
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('membership.requiresTier', { tier: '' }).replace('+', '').trim() || t('membership.currentTier')}</span>
            <select style={inputStyle} value={form.min_tier} onChange={(e) => setField('min_tier', e.target.value)}>
              <option value="bronze">{t('membership.tiers.bronze')}</option>
              <option value="silver">{t('membership.tiers.silver')}</option>
              <option value="gold">{t('membership.tiers.gold')}</option>
              <option value="diamond">{t('membership.tiers.diamond')}</option>
            </select>
          </label>
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('credits.admin.creditCost')}</span>
            <input style={inputStyle} type="number" min="1" step="1" value={form.credit_cost} onChange={(e) => setField('credit_cost', e.target.value)} required />
          </label>
          <label className="discounts-check" style={{ color: palette.fg }}>
            <input type="checkbox" checked={form.is_active} onChange={(e) => setField('is_active', e.target.checked)} />
            {t('credits.admin.active')}
          </label>
          {formError && <p className="discounts-error" role="alert" style={{ color: 'var(--danger)' }}>{formError}</p>}
          <div className="discounts-form__actions">
            <button type="submit" className="btn-primary" disabled={saving} style={{ backgroundColor: palette.accent, color: 'var(--on-accent)' }}>
              {t('credits.admin.save')}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setFormOpen(false)} aria-label={t('common.cancel')} title={t('common.cancel')} style={{ borderColor: palette.border, color: palette.fg }}>
              ✕
            </button>
          </div>
        </form>
      )}

      {rewards.length === 0 ? (
        <p className="panel discounts-empty" style={{ color: palette.muted, backgroundColor: palette.panelBg, borderColor: palette.border }}>
          {t('credits.admin.empty')}
        </p>
      ) : (
        <ul className="discounts-list">
          {rewards.map((reward) => (
            <li key={reward.id} className="panel discounts-row" style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}>
              <span className="discounts-row__badge" style={{ backgroundColor: 'var(--accent-soft)', color: palette.accent }}>
                {t('credits.cost', { count: Number(reward.credit_cost).toLocaleString(language) })}
              </span>
              <span className="discounts-row__main">
                <strong style={{ color: palette.fg }}>{reward.title}</strong>
                <span style={{ color: palette.muted }}>
                  {reward.kind === 'voucher' ? t('credits.voucherReward') : t('credits.freebieReward')}
                  {reward.voucher?.code ? ` · ${reward.voucher.code}` : ''}
                  {reward.product ? ` · ${reward.product.name}` : ''}
                  {reward.min_tier && reward.min_tier !== 'bronze' ? ` · ${t('membership.requiresTier', { tier: t(`membership.tiers.${reward.min_tier}`) })}` : ''}
                </span>
              </span>
              <span className={`discounts-row__state${reward.is_active ? ' is-active' : ''}`}>{reward.is_active ? t('credits.admin.active') : t('credits.admin.deactivate')}</span>
              <span className="discounts-row__actions">
                <button type="button" className="btn-secondary" onClick={() => startEdit(reward)} style={{ borderColor: palette.border, color: palette.fg }}>{t('credits.admin.edit')}</button>
                <button type="button" className="btn-secondary" onClick={() => toggleActive(reward)} style={{ borderColor: palette.border, color: palette.fg }}>
                  {reward.is_active ? t('credits.admin.deactivate') : t('credits.admin.activate')}
                </button>
                {confirmId === reward.id ? (
                  <button type="button" className="btn-danger" onClick={() => remove(reward)} style={{ color: 'var(--danger)' }}>{t('credits.admin.delete')}</button>
                ) : (
                  <button type="button" className="btn-secondary" onClick={() => setConfirmId(reward.id)} style={{ borderColor: palette.border, color: palette.fg }}>{t('credits.admin.delete')}</button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      <form className="panel discounts-form" style={{ backgroundColor: palette.panelBg, borderColor: palette.border, marginTop: '1rem' }} onSubmit={applyAdjust}>
        <h3 className="analytics-subtitle" style={{ color: palette.muted, marginTop: 0 }}>{t('credits.admin.adjust')}</h3>
        <label className="discounts-field">
          <span style={{ color: palette.muted }}>{t('credits.admin.account')}</span>
          <select style={inputStyle} value={adjust.account_id} onChange={(e) => setAdjust((c) => ({ ...c, account_id: e.target.value }))} required>
            <option value="" disabled>—</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.account_id}>
                {account.name || account.username} ({account.email}) · {account.balance} {t('credits.unit')}
              </option>
            ))}
          </select>
        </label>
        <label className="discounts-field">
          <span style={{ color: palette.muted }}>{t('credits.admin.amount')}</span>
          <input style={inputStyle} type="number" step="1" value={adjust.amount} onChange={(e) => setAdjust((c) => ({ ...c, amount: e.target.value }))} required />
        </label>
        <label className="discounts-field">
          <span style={{ color: palette.muted }}>{t('credits.admin.note')}</span>
          <input style={inputStyle} value={adjust.note} onChange={(e) => setAdjust((c) => ({ ...c, note: e.target.value }))} />
        </label>
        <div className="discounts-form__actions">
          <button type="submit" className="btn-primary" disabled={accounts.length === 0} style={{ backgroundColor: palette.accent, color: 'var(--on-accent)' }}>
            {t('credits.admin.apply')}
          </button>
        </div>
      </form>
    </div>
  );
}
