import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import { walletApi, creditsApi } from '../api/client';
import { formatPrice } from '../data/catalog';
import QRCode from 'qrcode';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { useLiveEvents } from '../hooks/liveEvents';
import PageShell from '../components/layout/PageShell';
import AuthNotice from '../components/auth/AuthNotice';

export default function WalletPage() {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { user, ready } = useAuth();
  const isDark = theme === 'dark';

  useDocumentTitle(t('wallet.title'));

  const [balance, setBalance] = useState(null);
  const [creditsBalance, setCreditsBalance] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [qrStatus, setQrStatus] = useState('pending');
  const [secondsLeft, setSecondsLeft] = useState(900);
  const [qrData, setQrData] = useState(null);
  const [qrImage, setQrImage] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await walletApi.get();
      setBalance(Number(data?.wallet?.balance || 0));
      creditsApi.get()
        .then((creditsData) => setCreditsBalance(Number(creditsData?.credits?.balance || 0)))
        .catch(() => setCreditsBalance(0));
      setTransactions(Array.isArray(data?.transactions) ? data.transactions : []);
    } catch {
      setBalance(0);
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) load();
    else setLoading(false);
  }, [user, load]);

  useLiveEvents((event) => {
    if (event.type === 'wallet.topup_completed' && qrData && event.transactionId === qrData.transaction_id) {
      setQrStatus('completed');
      setNotice({ type: 'success', text: t('wallet.bank.paidSuccess') });
      load();
    } else if (event.type === 'wallet.changed') {
      load();
    }
  });

  // Polling fallback while a QR is pending (SSE is primary).
  useEffect(() => {
    if (!qrData || qrStatus !== 'pending') return undefined;
    const timer = setInterval(async () => {
      try {
        const data = await walletApi.topupStatus(qrData.transaction_id);
        if (data?.status === 'completed') {
          setQrStatus('completed');
          setNotice({ type: 'success', text: t('wallet.bank.paidSuccess') });
          load();
        } else if (data?.status === 'expired') {
          setQrStatus('expired');
        }
      } catch { /* keep waiting; next tick retries */ }
    }, 3000);
    return () => clearInterval(timer);
  }, [qrData, qrStatus, load, t]);

  useEffect(() => {
    if (!qrData || qrStatus !== 'pending') return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((value) => {
        if (value <= 1) {
          setQrStatus('expired');
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [qrData, qrStatus]);

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const surface = 'var(--surface)';
  const accent = 'var(--accent)';

  const submitTopup = async (event) => {
    event.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setNotice({ type: 'error', text: t('wallet.topupAmount') });
      return;
    }
    setSubmitting(true);
    setNotice(null);
    try {
      const data = await walletApi.topup(value, note.trim() || undefined);
      setAmount('');
      setNote('');
      setNotice({ type: 'success', text: t('wallet.requestSubmitted') });
      if (data?.qr_content) {
        setQrData(data);
        setQrStatus('pending');
        setSecondsLeft(Number(data.expires_in_seconds || 900));
        const image = await QRCode.toDataURL(data.qr_content, { width: 280, margin: 2 });
        setQrImage(image);
      } else {
        setQrData(null);
        setQrImage('');
      }
      await load();
    } catch (error) {
      setNotice({ type: 'error', text: error.message || t('wallet.topup') });
    } finally {
      setSubmitting(false);
    }
  };

  const shell = (children) => (
    <PageShell wide eyebrow={t('wallet.eyebrow')} title={t('wallet.title')} subtitle={t('wallet.subtitle')}>
      {children}
    </PageShell>
  );

  if (!ready) return shell(<p style={{ color: muted }}>{t('common.loading')}</p>);

  if (!user) {
    return shell(
      <div className="cart-empty panel" style={{ backgroundColor: surface, borderColor: border, color: muted }}>
        <p className="cart-empty__title" style={{ color: fg }}>{t('checkout.signInTitle')}</p>
        <p>{t('checkout.signInText')}</p>
        <Link to="/login" state={{ from: '/wallet' }} className="btn-primary" style={{ backgroundColor: accent, color: 'var(--on-accent)' }}>
          {t('checkout.signIn')}
        </Link>
      </div>,
    );
  }

  const inputStyle = {
    width: '100%', minWidth: 0, padding: '0.55rem 0.7rem', borderRadius: '0.45rem',
    border: `1px solid ${border}`, backgroundColor: 'var(--bg)', color: fg,
    fontSize: '0.9rem', fontFamily: 'inherit', boxSizing: 'border-box',
  };

  return shell(
    <>
      {notice && <AuthNotice type={notice.type}>{notice.text}</AuthNotice>}

      <div className="panel" style={{ backgroundColor: surface, borderColor: border, padding: '1.1rem 1.25rem' }}>
        <span style={{ color: muted, fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
          {t('wallet.balance')}
        </span>
        <strong style={{ display: 'block', color: fg, fontSize: '2rem', marginTop: '0.25rem' }}>
          {loading || balance === null ? '—' : formatPrice(balance, language)}
        </strong>
        <p style={{ color: muted, fontSize: '0.85rem', margin: '0.4rem 0 0' }}>{t('wallet.qrSoon')}</p>
        {creditsBalance !== null && (
          <p style={{ margin: '0.5rem 0 0', fontSize: '0.85rem' }}>
            <Link to="/credits" style={{ color: accent }}>
              {t('credits.title')}: {creditsBalance.toLocaleString(language)} {t('credits.unit')}
            </Link>
          </p>
        )}
      </div>

      <form className="panel" style={{ backgroundColor: surface, borderColor: border, padding: '1.1rem 1.25rem', marginTop: '1rem' }} onSubmit={submitTopup}>
        <h2 className="panel-title" style={{ color: fg }}>{t('wallet.topup')}</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
          <label>
            <span style={{ color: muted, fontSize: '0.8rem' }}>{t('wallet.topupAmount')}</span>
            <input style={inputStyle} type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </label>
          <label>
            <span style={{ color: muted, fontSize: '0.8rem' }}>{t('wallet.topupNote')}</span>
            <input style={inputStyle} value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} />
          </label>
        </div>
        <button type="submit" className="btn-primary" disabled={submitting} style={{ backgroundColor: accent, color: 'var(--on-accent)', marginTop: '0.85rem' }}>
          {t('wallet.topup')}
        </button>
      </form>

      {qrData && (
        <section className="panel" style={{ backgroundColor: surface, borderColor: border, padding: '1.1rem 1.25rem', marginTop: '1rem', textAlign: 'center' }}>
          <h2 className="panel-title" style={{ color: fg }}>{t('wallet.bank.scanHint')}</h2>
          {qrImage && <img src={qrImage} alt={t('wallet.bank.scanHint')} width="240" height="240" style={{ display: 'block', margin: '0.5rem auto', filter: qrStatus === 'expired' ? 'grayscale(1) opacity(0.45)' : 'none' }} />}
          <p style={{ color: fg, margin: '0.35rem 0' }}>
            {t('wallet.bank.amountVnd')}: <strong>{Number(qrData.amount_vnd || 0).toLocaleString('vi-VN')} ₫</strong>
          </p>
          <p style={{ color: muted, margin: '0.2rem 0', fontSize: '0.88rem' }}>
            {t('wallet.bank.memo')}: <strong style={{ color: fg, fontFamily: 'var(--font-mono)' }}>{qrData.reference_code}</strong>
          </p>
          {qrData.bank && (
            <p style={{ color: muted, margin: '0.2rem 0', fontSize: '0.85rem' }}>
              {qrData.bank.name} · {qrData.bank.account_number} · {qrData.bank.account_name}
            </p>
          )}
          {qrStatus === 'completed' ? (
            <p style={{ color: 'var(--success)', margin: '0.5rem 0 0', fontSize: '0.9rem', fontWeight: 600 }}>{t('wallet.bank.paidSuccess')}</p>
          ) : qrStatus === 'expired' ? (
            <p style={{ color: 'var(--danger)', margin: '0.5rem 0 0', fontSize: '0.9rem' }}>{t('wallet.bank.qrExpired')}</p>
          ) : (
            <p style={{ color: muted, margin: '0.5rem 0 0', fontSize: '0.85rem' }}>
              {t('wallet.bank.waitingPayment', { time: `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(secondsLeft % 60).padStart(2, '0')}` })}
            </p>
          )}
          <button
            type="button" className="btn-secondary" onClick={() => { setQrData(null); setQrImage(''); }}
            style={{ borderColor: border, color: fg, marginTop: '0.7rem' }}
          >
            {t('vouchers.remove')}
          </button>
        </section>
      )}

      <section className="panel" style={{ backgroundColor: surface, borderColor: border, padding: '1.1rem 1.25rem', marginTop: '1rem' }}>
        <h2 className="panel-title" style={{ color: fg }}>{t('wallet.transactions')}</h2>
        {transactions.length === 0 ? (
          <p style={{ color: muted }}>{t('wallet.empty')}</p>
        ) : (
          <ul className="analytics-status">
            {transactions.map((tx) => (
              <li key={tx.id}>
                <span style={{ color: fg }}>
                  {t(`wallet.types.${tx.type}`)}
                  <span style={{ color: muted }}>
                    {' · '}{String(tx.created_at || '').slice(0, 10)}
                    {tx.status !== 'completed' ? ` · ${t(`wallet.${tx.status}`)}` : ''}
                    {tx.note ? ` · ${tx.note}` : ''}
                  </span>
                </span>
                <strong style={{ color: Number(tx.amount) < 0 ? 'var(--danger)' : 'var(--success)' }}>
                  {Number(tx.amount) < 0 ? '−' : '+'}{formatPrice(Math.abs(Number(tx.amount)), language)}
                </strong>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>,
  );
}
