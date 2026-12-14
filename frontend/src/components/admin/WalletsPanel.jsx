import { useCallback, useEffect, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { walletApi } from '../../api/client';
import { formatPrice, usdFromVndInput } from '../../data/catalog';

export default function WalletsPanel({ palette, onNotice }) {
  const { t, language } = useLanguage();
  const [wallets, setWallets] = useState([]);
  const [topups, setTopups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adjust, setAdjust] = useState({ account_id: '', amount: '', note: '' });
  const [banks, setBanks] = useState([]);
  const [bankForm, setBankForm] = useState({
    bank_bin: '', bank_name: '', account_number: '', account_name: '',
    merchant_city: 'HO CHI MINH', vnd_per_usd: '26000', is_enabled: false, webhook_secret: '',
  });
  const [bankSaving, setBankSaving] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [walletData, topupData, settingsData] = await Promise.all([
        walletApi.adminList().catch(() => ({ items: [] })),
        walletApi.adminTopups().catch(() => ({ items: [] })),
        walletApi.adminPaymentSettings().catch(() => null),
      ]);
      setWallets(Array.isArray(walletData?.items) ? walletData.items : []);
      setTopups(Array.isArray(topupData?.items) ? topupData.items : []);
      if (Array.isArray(settingsData?.banks)) setBanks(settingsData.banks);
      if (settingsData?.settings) {
        const s = settingsData.settings;
        setBankForm({
          bank_bin: s.bank_bin || '', bank_name: s.bank_name || '',
          account_number: s.account_number || '', account_name: s.account_name || '',
          merchant_city: s.merchant_city || 'HO CHI MINH',
          vnd_per_usd: String(s.vnd_per_usd || 26000), is_enabled: Boolean(s.is_enabled),
          webhook_secret: s.webhook_secret || '',
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const inputStyle = {
    width: '100%', minWidth: 0, padding: '0.45rem 0.6rem', borderRadius: '0.35rem',
    border: `1px solid ${palette.border}`, backgroundColor: palette.panelBg, color: palette.fg,
    fontSize: '0.85rem', fontFamily: 'inherit', boxSizing: 'border-box',
  };

  const handleTopup = async (id, action) => {
    try {
      if (action === 'approve') await walletApi.approveTopup(id);
      else await walletApi.rejectTopup(id);
      onNotice?.('success', action === 'approve' ? t('wallet.admin.approved') : t('wallet.admin.rejected'));
      await load();
    } catch (error) {
      onNotice?.('error', error.message);
    }
  };

  const applyAdjust = async (event) => {
    event.preventDefault();
    const amount = Number(adjust.amount);
    if (!adjust.account_id || !Number.isFinite(amount) || amount === 0) return;
    setSaving(true);
    try {
      await walletApi.adjust({
        account_id: Number(adjust.account_id),
        amount: usdFromVndInput(amount),
        note: adjust.note.trim() || undefined,
      });
      onNotice?.('success', t('wallet.admin.adjusted'));
      setAdjust({ account_id: adjust.account_id, amount: '', note: '' });
      await load();
    } catch (error) {
      onNotice?.('error', error.message);
    } finally {
      setSaving(false);
    }
  };

  const saveBankSettings = async (event) => {
    event.preventDefault();
    setBankSaving(true);
    try {
      await walletApi.updatePaymentSettings({
        ...bankForm,
        vnd_per_usd: Number(bankForm.vnd_per_usd),
      });
      onNotice?.('success', t('wallet.bank.saved'));
      await load();
    } catch (error) {
      onNotice?.('error', error.message);
    } finally {
      setBankSaving(false);
    }
  };

  if (loading) return <p style={{ color: palette.muted }}>{t('common.loading')}</p>;

  return (
    <div className="discounts-panel">
      <div className="panel-head">
        <div>
          <h2 className="workspace-panel-title" style={{ color: palette.fg }}>{t('wallet.admin.title')}</h2>
          <p className="workspace-panel-sub" style={{ color: palette.muted }}>{t('wallet.admin.subtitle')}</p>
        </div>
      </div>

      <h3 className="analytics-subtitle" style={{ color: palette.muted }}>{t('wallet.admin.pendingTopups')}</h3>
      {topups.length === 0 ? (
        <p style={{ color: palette.muted }}>{t('wallet.admin.emptyTopups')}</p>
      ) : (
        <ul className="discounts-list">
          {topups.map((request) => (
            <li key={request.id} className="panel discounts-row" style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}>
              <span className="discounts-row__main">
                <strong style={{ color: palette.fg }}>
                  {request.name || request.username} · {formatPrice(request.amount, language)}
                </strong>
                <span style={{ color: palette.muted }}>
                  {request.email} · {String(request.created_at || '').slice(0, 10)}
                  {request.amount_vnd ? ` · ${Number(request.amount_vnd).toLocaleString('vi-VN')} ₫ · ${request.reference_code || ''}` : ''}
                  {request.note ? ` · ${request.note}` : ''}
                </span>
              </span>
              <span className="discounts-row__actions">
                <button type="button" className="btn-primary" onClick={() => handleTopup(request.id, 'approve')} style={{ backgroundColor: palette.accent, color: 'var(--on-accent)' }}>
                  {t('wallet.admin.approve')}
                </button>
                <button type="button" className="btn-secondary" onClick={() => handleTopup(request.id, 'reject')} style={{ borderColor: palette.border, color: palette.fg }}>
                  {t('wallet.admin.reject')}
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <h3 className="analytics-subtitle" style={{ color: palette.muted }}>{t('wallet.admin.wallets')}</h3>
      {wallets.length === 0 ? (
        <p style={{ color: palette.muted }}>{t('wallet.empty')}</p>
      ) : (
        <ul className="analytics-status">
          {wallets.map((wallet) => (
            <li key={wallet.id}>
              <span style={{ color: palette.fg }}>
                {wallet.name || wallet.username}
                <span style={{ color: palette.muted }}> · {wallet.email}</span>
              </span>
              <strong style={{ color: palette.fg }}>{formatPrice(wallet.balance, language)}</strong>
            </li>
          ))}
        </ul>
      )}

      <form className="panel discounts-form" style={{ backgroundColor: palette.panelBg, borderColor: palette.border, marginTop: '1rem' }} onSubmit={applyAdjust}>
        <h3 className="analytics-subtitle" style={{ color: palette.muted, marginTop: 0 }}>{t('wallet.admin.adjust')}</h3>
        <label className="discounts-field">
          <span style={{ color: palette.muted }}>{t('wallet.admin.account')}</span>
          <select style={inputStyle} value={adjust.account_id} onChange={(e) => setAdjust((c) => ({ ...c, account_id: e.target.value }))} required>
            <option value="" disabled>—</option>
            {wallets.map((wallet) => (
              <option key={wallet.id} value={wallet.account_id}>
                {wallet.name || wallet.username} ({wallet.email})
              </option>
            ))}
          </select>
        </label>
        <label className="discounts-field">
          <span style={{ color: palette.muted }}>{t('wallet.admin.amount')} (VNĐ)</span>
          <input style={inputStyle} type="number" step="1000" value={adjust.amount} onChange={(e) => setAdjust((c) => ({ ...c, amount: e.target.value }))} required />
        </label>
        <label className="discounts-field">
          <span style={{ color: palette.muted }}>{t('wallet.admin.note')}</span>
          <input style={inputStyle} value={adjust.note} onChange={(e) => setAdjust((c) => ({ ...c, note: e.target.value }))} />
        </label>
        <div className="discounts-form__actions">
          <button type="submit" className="btn-primary" disabled={saving || wallets.length === 0} style={{ backgroundColor: palette.accent, color: 'var(--on-accent)' }}>
            {t('wallet.admin.apply')}
          </button>
        </div>
      </form>

      <form className="panel discounts-form" style={{ backgroundColor: palette.panelBg, borderColor: palette.border, marginTop: '1rem' }} onSubmit={saveBankSettings}>
        <h3 className="analytics-subtitle" style={{ color: palette.muted, marginTop: 0 }}>{t('wallet.bank.title')}</h3>
        <p style={{ color: palette.muted, fontSize: '0.85rem', margin: '0 0 0.6rem' }}>{t('wallet.bank.subtitle')}</p>
        <label className="discounts-field">
          <span style={{ color: palette.muted }}>{t('wallet.bank.bank')}</span>
          <select
            style={inputStyle} value={bankForm.bank_bin}
            onChange={(e) => {
              const bank = banks.find((b) => b.bin === e.target.value);
              setBankForm((c) => ({ ...c, bank_bin: e.target.value, bank_name: bank?.name || '' }));
            }}
          >
            <option value="" disabled>—</option>
            {banks.map((bank) => (
              <option key={bank.bin} value={bank.bin}>{bank.name} ({bank.bin})</option>
            ))}
          </select>
        </label>
        <label className="discounts-field">
          <span style={{ color: palette.muted }}>{t('wallet.bank.accountNumber')}</span>
          <input style={inputStyle} value={bankForm.account_number} onChange={(e) => setBankForm((c) => ({ ...c, account_number: e.target.value }))} />
        </label>
        <label className="discounts-field">
          <span style={{ color: palette.muted }}>{t('wallet.bank.accountName')}</span>
          <input style={inputStyle} value={bankForm.account_name} onChange={(e) => setBankForm((c) => ({ ...c, account_name: e.target.value }))} />
        </label>
        <label className="discounts-field">
          <span style={{ color: palette.muted }}>{t('wallet.bank.city')}</span>
          <input style={inputStyle} value={bankForm.merchant_city} onChange={(e) => setBankForm((c) => ({ ...c, merchant_city: e.target.value }))} />
        </label>
        <label className="discounts-field">
          <span style={{ color: palette.muted }}>{t('wallet.bank.rate')}</span>
          <input style={inputStyle} type="number" min="1" step="1" value={bankForm.vnd_per_usd} onChange={(e) => setBankForm((c) => ({ ...c, vnd_per_usd: e.target.value }))} />
        </label>
        <label className="discounts-check" style={{ color: palette.fg }}>
          <input type="checkbox" checked={bankForm.is_enabled} onChange={(e) => setBankForm((c) => ({ ...c, is_enabled: e.target.checked }))} />
          {t('wallet.bank.enabled')}
        </label>
        {bankForm.webhook_secret && (
          <>
            <label className="discounts-field">
              <span style={{ color: palette.muted }}>{t('wallet.bank.webhookEndpoint')}</span>
              <input style={inputStyle} readOnly value={`${window.location.origin}/api/payment-webhooks/vietqr`} onFocus={(e) => e.target.select()} />
            </label>
            <label className="discounts-field">
              <span style={{ color: palette.muted }}>{t('wallet.bank.webhookSecret')}</span>
              <input style={{ ...inputStyle, fontFamily: 'var(--font-mono)', fontSize: '0.75rem' }} readOnly value={bankForm.webhook_secret} onFocus={(e) => e.target.select()} />
            </label>
            <p style={{ color: palette.muted, fontSize: '0.82rem', margin: 0 }}>{t('wallet.bank.webhookHint')}</p>
          </>
        )}
        <div className="discounts-form__actions">
          <button type="submit" className="btn-primary" disabled={bankSaving} style={{ backgroundColor: palette.accent, color: 'var(--on-accent)' }}>
            {t('wallet.bank.save')}
          </button>
        </div>
      </form>
    </div>
  );
}
