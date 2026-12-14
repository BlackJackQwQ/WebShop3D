import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import { notificationApi } from '../api/client';
import useDocumentTitle from '../hooks/useDocumentTitle';
import PageShell from '../components/layout/PageShell';

export default function NotificationsPage() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  const isDark = theme === 'dark';

  useDocumentTitle(t('notifications.title'));

  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await notificationApi.list(50);
      setItems(Array.isArray(data?.items) ? data.items : []);
      setUnread(Number(data?.unread || 0));
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) load();
    else setLoading(false);
  }, [user, load]);

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const surface = 'var(--surface)';
  const accent = 'var(--accent)';

  const localVars = (item) => {
    const vars = { ...(item.vars || {}) };
    for (const key of ['toTier', 'fromTier']) {
      if (vars[key]) vars[key] = t(`membership.tiers.${vars[key]}`);
    }
    return vars;
  };

  const openItem = async (item) => {
    if (!item.is_read) {
      setItems((current) => current.map((row) => (row.id === item.id ? { ...row, is_read: true } : row)));
      setUnread((value) => Math.max(0, value - 1));
      notificationApi.markRead(item.id).catch(() => {});
    }
    if (item.link) navigate(item.link);
  };

  const markAll = async () => {
    try {
      await notificationApi.markAllRead();
      setItems((current) => current.map((row) => ({ ...row, is_read: true })));
      setUnread(0);
    } catch { /* keep state */ }
  };

  const shell = (children) => (
    <PageShell wide eyebrow={t('notifications.title')} title={t('notifications.title')} subtitle={t('notifications.subtitle')}>
      {children}
    </PageShell>
  );

  if (!ready) return shell(<p style={{ color: muted }}>{t('common.loading')}</p>);

  if (!user) {
    return shell(
      <div className="cart-empty panel" style={{ backgroundColor: surface, borderColor: border, color: muted }}>
        <p className="cart-empty__title" style={{ color: fg }}>{t('checkout.signInTitle')}</p>
        <p>{t('checkout.signInText')}</p>
        <Link to="/login" state={{ from: '/notifications' }} className="btn-primary" style={{ backgroundColor: accent, color: 'var(--on-accent)' }}>
          {t('checkout.signIn')}
        </Link>
      </div>,
    );
  }

  return shell(
    <section className="panel" style={{ backgroundColor: surface, borderColor: border, padding: '1.1rem 1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.6rem' }}>
        <strong style={{ color: fg }}>{t('notifications.title')}{unread > 0 ? ` (${unread})` : ''}</strong>
        {unread > 0 && (
          <button type="button" className="btn-secondary" onClick={markAll} style={{ borderColor: border, color: fg }}>
            {t('notifications.markAllRead')}
          </button>
        )}
      </div>
      {loading ? (
        <p style={{ color: muted }}>{t('common.loading')}</p>
      ) : items.length === 0 ? (
        <p style={{ color: muted }}>{t('notifications.empty')}</p>
      ) : (
        <ul className="analytics-status">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => openItem(item)}
                style={{
                  display: 'flex', gap: '0.55rem', alignItems: 'flex-start', width: '100%', textAlign: 'left',
                  padding: '0.35rem 0.2rem', border: 'none', background: 'transparent', cursor: 'pointer',
                  fontFamily: 'inherit', color: fg,
                }}
              >
                {!item.is_read && (
                  <span aria-hidden="true" style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: 'var(--accent)', marginTop: '0.35rem', flexShrink: 0 }} />
                )}
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontWeight: item.is_read ? 400 : 600, fontSize: '0.92rem' }}>
                    {t(item.title_key, localVars(item))}
                  </span>
                  <span style={{ display: 'block', fontSize: '0.78rem', color: muted }}>
                    {String(item.created_at || '').slice(0, 16).replace('T', ' ')}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>,
  );
}
