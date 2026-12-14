import { useCallback, useEffect, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { membershipApi, voucherApi } from '../../api/client';
import { formatPrice, vndInputValue, usdFromVndInput } from '../../data/catalog';

const EMPTY_PLAN = { id: null, title: '', price_usd: '', duration_days: '30', bonus_multiplier: '1', is_active: true };

export default function MembershipPanel({ palette, onNotice }) {
  const { t, language } = useLanguage();
  const [settings, setSettings] = useState({
    silver_vnd: '1000000', gold_vnd: '2000000', diamond_vnd: '5000000',
    mult_silver: '1.5', mult_gold: '2', mult_diamond: '3',
    welcome_silver_voucher_id: '', welcome_gold_voucher_id: '', welcome_diamond_voucher_id: '',
  });
  const [vouchers, setVouchers] = useState([]);
  const [distributions, setDistributions] = useState([]);
  const [activeSubscriptions, setActiveSubscriptions] = useState(0);
  const [plans, setPlans] = useState([]);
  const [planForm, setPlanForm] = useState(EMPTY_PLAN);
  const [planOpen, setPlanOpen] = useState(false);
  const [planError, setPlanError] = useState('');
  const [confirmPlanId, setConfirmPlanId] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [settingsData, statsData, plansData] = await Promise.all([
        membershipApi.adminSettings().catch(() => null),
        membershipApi.adminStats().catch(() => null),
        membershipApi.adminPlans().catch(() => ({ items: [] })),
      ]);
      const s = settingsData?.settings;
      if (s) {
        setSettings({
          silver_vnd: String(s.silver_vnd), gold_vnd: String(s.gold_vnd), diamond_vnd: String(s.diamond_vnd),
          mult_silver: String(s.mult_silver), mult_gold: String(s.mult_gold), mult_diamond: String(s.mult_diamond),
          welcome_silver_voucher_id: s.welcome_silver_voucher_id ? String(s.welcome_silver_voucher_id) : '',
          welcome_gold_voucher_id: s.welcome_gold_voucher_id ? String(s.welcome_gold_voucher_id) : '',
          welcome_diamond_voucher_id: s.welcome_diamond_voucher_id ? String(s.welcome_diamond_voucher_id) : '',
        });
      }
      setDistributions(Array.isArray(statsData?.stats?.tiers) ? statsData.stats.tiers : []);
      setActiveSubscriptions(Number(statsData?.stats?.activeSubscriptions || 0));
      setPlans(Array.isArray(plansData?.items) ? plansData.items : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    voucherApi.adminList()
      .then((data) => setVouchers(Array.isArray(data?.items) ? data.items : []))
      .catch(() => setVouchers([]));
  }, []);

  const inputStyle = {
    width: '100%', minWidth: 0, padding: '0.45rem 0.6rem', borderRadius: '0.35rem',
    border: `1px solid ${palette.border}`, backgroundColor: palette.panelBg, color: palette.fg,
    fontSize: '0.85rem', fontFamily: 'inherit', boxSizing: 'border-box',
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    try {
      await membershipApi.updateSettings({
        silver_vnd: Number(settings.silver_vnd),
        gold_vnd: Number(settings.gold_vnd),
        diamond_vnd: Number(settings.diamond_vnd),
        mult_silver: Number(settings.mult_silver),
        mult_gold: Number(settings.mult_gold),
        mult_diamond: Number(settings.mult_diamond),
        welcome_silver_voucher_id: settings.welcome_silver_voucher_id || null,
        welcome_gold_voucher_id: settings.welcome_gold_voucher_id || null,
        welcome_diamond_voucher_id: settings.welcome_diamond_voucher_id || null,
      });
      onNotice?.('success', t('membership.admin.settingsSaved'));
      await load();
    } catch (error) {
      onNotice?.('error', error.message);
    }
  };

  const setPlanField = (field, value) => setPlanForm((c) => ({ ...c, [field]: value }));

  const startCreatePlan = () => {
    setPlanForm(EMPTY_PLAN);
    setPlanError('');
    setConfirmPlanId(null);
    setPlanOpen(true);
  };

  const startEditPlan = (plan) => {
    setPlanForm({
      id: plan.id, title: plan.title, price_usd: vndInputValue(plan.price_vnd ?? 0),
      duration_days: String(plan.duration_days), bonus_multiplier: String(plan.bonus_multiplier),
      is_active: Boolean(plan.is_active),
    });
    setPlanError('');
    setConfirmPlanId(null);
    setPlanOpen(true);
  };

  const savePlan = async (event) => {
    event.preventDefault();
    if (!planForm.title.trim()) return setPlanError(t('membership.admin.planTitle'));
    const payload = {
      title: planForm.title.trim(),
      price_vnd: usdFromVndInput(planForm.price_usd),
      duration_days: Number(planForm.duration_days),
      bonus_multiplier: Number(planForm.bonus_multiplier),
      is_active: planForm.is_active,
    };
    try {
      if (planForm.id) {
        await membershipApi.updatePlan({ id: planForm.id, ...payload });
        onNotice?.('success', t('membership.admin.planUpdated'));
      } else {
        await membershipApi.createPlan(payload);
        onNotice?.('success', t('membership.admin.planCreated'));
      }
      setPlanForm(EMPTY_PLAN);
      setPlanOpen(false);
      await load();
    } catch (error) {
      setPlanError(error.message);
    }
  };

  const togglePlan = async (plan) => {
    try {
      await membershipApi.updatePlan({ ...plan, is_active: !plan.is_active });
      await load();
    } catch (error) {
      onNotice?.('error', error.message);
    }
  };

  const removePlan = async (plan) => {
    try {
      await membershipApi.removePlan(plan.id);
      onNotice?.('success', t('membership.admin.planRemoved'));
      setConfirmPlanId(null);
      await load();
    } catch (error) {
      onNotice?.('error', error.message);
    }
  };

  if (loading) return <p style={{ color: palette.muted }}>{t('common.loading')}</p>;

  const voucherSelect = (labelKey, field) => (
    <label className="discounts-field">
      <span style={{ color: palette.muted }}>{t(labelKey)}</span>
      <select style={inputStyle} value={settings[field]} onChange={(e) => setSettings((c) => ({ ...c, [field]: e.target.value }))}>
        <option value="">{t('membership.admin.none')}</option>
        {vouchers.map((voucher) => (
          <option key={voucher.id} value={voucher.id}>{voucher.code} · {voucher.title}</option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="discounts-panel">
      <div className="panel-head">
        <div>
          <h2 className="workspace-panel-title" style={{ color: palette.fg }}>{t('membership.admin.title')}</h2>
          <p className="workspace-panel-sub" style={{ color: palette.muted }}>{t('membership.admin.subtitle')}</p>
        </div>
      </div>

      <form className="panel discounts-form" style={{ backgroundColor: palette.panelBg, borderColor: palette.border }} onSubmit={saveSettings}>
        <label className="discounts-field">
          <span style={{ color: palette.muted }}>{t('membership.admin.silverVnd')}</span>
          <input style={inputStyle} type="number" min="0" step="1000" value={settings.silver_vnd} onChange={(e) => setSettings((c) => ({ ...c, silver_vnd: e.target.value }))} required />
        </label>
        <label className="discounts-field">
          <span style={{ color: palette.muted }}>{t('membership.admin.goldVnd')}</span>
          <input style={inputStyle} type="number" min="0" step="1000" value={settings.gold_vnd} onChange={(e) => setSettings((c) => ({ ...c, gold_vnd: e.target.value }))} required />
        </label>
        <label className="discounts-field">
          <span style={{ color: palette.muted }}>{t('membership.admin.diamondVnd')}</span>
          <input style={inputStyle} type="number" min="0" step="1000" value={settings.diamond_vnd} onChange={(e) => setSettings((c) => ({ ...c, diamond_vnd: e.target.value }))} required />
        </label>
        <label className="discounts-field">
          <span style={{ color: palette.muted }}>{t('membership.admin.multSilver')}</span>
          <input style={inputStyle} type="number" min="0" step="0.1" value={settings.mult_silver} onChange={(e) => setSettings((c) => ({ ...c, mult_silver: e.target.value }))} required />
        </label>
        <label className="discounts-field">
          <span style={{ color: palette.muted }}>{t('membership.admin.multGold')}</span>
          <input style={inputStyle} type="number" min="0" step="0.1" value={settings.mult_gold} onChange={(e) => setSettings((c) => ({ ...c, mult_gold: e.target.value }))} required />
        </label>
        <label className="discounts-field">
          <span style={{ color: palette.muted }}>{t('membership.admin.multDiamond')}</span>
          <input style={inputStyle} type="number" min="0" step="0.1" value={settings.mult_diamond} onChange={(e) => setSettings((c) => ({ ...c, mult_diamond: e.target.value }))} required />
        </label>
        {voucherSelect('membership.admin.welcomeSilver', 'welcome_silver_voucher_id')}
        {voucherSelect('membership.admin.welcomeGold', 'welcome_gold_voucher_id')}
        {voucherSelect('membership.admin.welcomeDiamond', 'welcome_diamond_voucher_id')}
        <div className="discounts-form__actions">
          <button type="submit" className="btn-primary" style={{ backgroundColor: palette.accent, color: 'var(--on-accent)' }}>
            {t('membership.admin.saveSettings')}
          </button>
        </div>
      </form>

      <h3 className="analytics-subtitle" style={{ color: palette.muted }}>{t('membership.admin.distribution')}</h3>
      <ul className="analytics-status">
        {distributions.map((row) => (
          <li key={row.tier}>
            <span style={{ color: palette.fg }}>{t(`membership.tiers.${row.tier}`)}</span>
            <strong style={{ color: palette.fg }}>{row.accounts}</strong>
          </li>
        ))}
        <li>
          <span style={{ color: palette.fg }}>{t('membership.admin.activeSubscriptions')}</span>
          <strong style={{ color: palette.fg }}>{activeSubscriptions}</strong>
        </li>
      </ul>

      <div className="panel-head" style={{ marginTop: '1.2rem' }}>
        <h3 className="analytics-subtitle" style={{ color: palette.muted, margin: 0 }}>{t('membership.admin.plans')}</h3>
        <button type="button" className="btn-primary" onClick={startCreatePlan} style={{ backgroundColor: palette.accent, color: 'var(--on-accent)' }}>
          +
        </button>
      </div>

      {planOpen && (
        <form className="panel discounts-form" style={{ backgroundColor: palette.panelBg, borderColor: palette.border }} onSubmit={savePlan}>
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('membership.admin.planTitle')}</span>
            <input style={inputStyle} value={planForm.title} onChange={(e) => setPlanField('title', e.target.value)} required />
          </label>
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('membership.admin.priceUsd')}</span>
            <input style={inputStyle} type="number" min="0" step="1000" value={planForm.price_usd} onChange={(e) => setPlanField('price_usd', e.target.value)} required />
          </label>
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('membership.admin.durationDays')}</span>
            <input style={inputStyle} type="number" min="1" step="1" value={planForm.duration_days} onChange={(e) => setPlanField('duration_days', e.target.value)} required />
          </label>
          <label className="discounts-field">
            <span style={{ color: palette.muted }}>{t('membership.admin.bonusMultiplier')}</span>
            <input style={inputStyle} type="number" min="0" step="0.1" value={planForm.bonus_multiplier} onChange={(e) => setPlanField('bonus_multiplier', e.target.value)} required />
          </label>
          <label className="discounts-check" style={{ color: palette.fg }}>
            <input type="checkbox" checked={planForm.is_active} onChange={(e) => setPlanField('is_active', e.target.checked)} />
            {t('membership.admin.active')}
          </label>
          {planError && <p className="discounts-error" role="alert" style={{ color: 'var(--danger)' }}>{planError}</p>}
          <div className="discounts-form__actions">
            <button type="submit" className="btn-primary" style={{ backgroundColor: palette.accent, color: 'var(--on-accent)' }}>
              {t('membership.admin.savePlan')}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setPlanOpen(false)} aria-label={t('common.cancel')} title={t('common.cancel')} style={{ borderColor: palette.border, color: palette.fg }}>
              ✕
            </button>
          </div>
        </form>
      )}

      {plans.length === 0 ? (
        <p style={{ color: palette.muted }}>{t('membership.admin.noPlans')}</p>
      ) : (
        <ul className="discounts-list">
          {plans.map((plan) => (
            <li key={plan.id} className="panel discounts-row" style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}>
              <span className="discounts-row__badge" style={{ backgroundColor: 'var(--accent-soft)', color: palette.accent }}>
                {formatPrice(plan.price_vnd, language)}
              </span>
              <span className="discounts-row__main">
                <strong style={{ color: palette.fg }}>{plan.title}</strong>
                <span style={{ color: palette.muted }}>
                  {t('membership.days', { count: plan.duration_days })} · +{plan.bonus_multiplier}x
                </span>
              </span>
              <span className={`discounts-row__state${plan.is_active ? ' is-active' : ''}`}>{plan.is_active ? t('membership.admin.active') : t('membership.admin.deactivate')}</span>
              <span className="discounts-row__actions">
                <button type="button" className="btn-secondary" onClick={() => startEditPlan(plan)} style={{ borderColor: palette.border, color: palette.fg }}>{t('membership.admin.edit')}</button>
                <button type="button" className="btn-secondary" onClick={() => togglePlan(plan)} style={{ borderColor: palette.border, color: palette.fg }}>
                  {plan.is_active ? t('membership.admin.deactivate') : t('membership.admin.activate')}
                </button>
                {confirmPlanId === plan.id ? (
                  <button type="button" className="btn-danger" onClick={() => removePlan(plan)} style={{ color: 'var(--danger)' }}>{t('membership.admin.delete')}</button>
                ) : (
                  <button type="button" className="btn-secondary" onClick={() => setConfirmPlanId(plan.id)} style={{ borderColor: palette.border, color: palette.fg }}>{t('membership.admin.delete')}</button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
