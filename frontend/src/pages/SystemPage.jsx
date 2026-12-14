import { useCallback, useEffect, useState } from 'react';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import useDocumentTitle from '../hooks/useDocumentTitle';
import PageShell from '../components/layout/PageShell';
import { ActivityIcon, ShieldCheckIcon } from '../components/icons/FlatIcons';

const SECURITY_KEYS = ['secAuth', 'secCsrf', 'secRbac', 'secRate', 'secSql', 'secHeaders'];

export default function SystemPage() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';
  const [health, setHealth] = useState(null);
  const [status, setStatus] = useState('checking');

  useDocumentTitle(t('system.title'));

  const checkHealth = useCallback(async () => {
    setStatus('checking');
    try {
      const response = await fetch('/api/health', { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('unhealthy');
      const data = await response.json();
      if (!data.ok) throw new Error('unhealthy');
      setHealth(data);
      setStatus('online');
    } catch {
      setHealth(null);
      setStatus('offline');
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const surface = 'var(--surface)';
  const accent = 'var(--accent)';

  const stack = [
    { title: t('system.frontend'), sub: t('system.frontendSub') },
    { title: t('system.api'), sub: t('system.apiSub') },
    { title: t('system.db'), sub: t('system.dbSub') },
  ];

  return (
    <PageShell wide eyebrow={t('system.eyebrow')} title={t('system.title')} subtitle={t('system.subtitle')}>
      <div className="system-layout">
        <section className="panel system-card" aria-label={t('system.apiStatus')}>
          <div className="system-card__head">
            <span className="system-card__icon" aria-hidden="true" style={{ backgroundColor: 'var(--accent-soft)', color: accent }}>
              <ActivityIcon size={18} />
            </span>
            <h2 style={{ color: fg }}>{t('system.apiStatus')}</h2>
            <span className={`system-status system-status--${status}`}>
              <span className="system-status__dot" aria-hidden="true" />
              {t(`system.${status}`)}
            </span>
          </div>

          <dl className="system-stats">
            <div className="system-stats__row">
              <dt style={{ color: muted }}>{t('system.api')}</dt>
              <dd style={{ color: fg }}>{status === 'online' ? (health?.node ?? '—') : '—'}</dd>
            </div>
            <div className="system-stats__row">
              <dt style={{ color: muted }}>{t('system.products')}</dt>
              <dd style={{ color: fg }}>{status === 'online' ? (health?.database?.products ?? '—') : '—'}</dd>
            </div>
            <div className="system-stats__row">
              <dt style={{ color: muted }}>{t('system.accounts')}</dt>
              <dd style={{ color: fg }}>{status === 'online' ? (health?.database?.accounts ?? '—') : '—'}</dd>
            </div>
          </dl>

          <button type="button" className="btn-secondary" onClick={checkHealth} style={{ borderColor: border, color: fg }}>
            {t('system.refresh')}
          </button>
        </section>

        <section className="panel system-card" aria-label={t('system.stackTitle')}>
          <h2 className="system-card__title" style={{ color: fg }}>{t('system.stackTitle')}</h2>
          <ol className="system-stack">
            {stack.map((layer, index) => (
              <li key={layer.title} className="system-stack__item">
                <span className="system-stack__index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                <span className="system-stack__body">
                  <strong style={{ color: fg }}>{layer.title}</strong>
                  <span style={{ color: muted }}>{layer.sub}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="panel system-card system-card--wide" aria-label={t('system.securityTitle')}>
          <div className="system-card__head">
            <span className="system-card__icon" aria-hidden="true" style={{ backgroundColor: 'var(--accent-soft)', color: accent }}>
              <ShieldCheckIcon size={18} />
            </span>
            <h2 style={{ color: fg }}>{t('system.securityTitle')}</h2>
          </div>
          <ul className="system-security">
            {SECURITY_KEYS.map(key => (
              <li key={key} style={{ color: fg }}>
                <span className="system-security__tick" aria-hidden="true">✓</span>
                {t(`system.${key}`)}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </PageShell>
  );
}
