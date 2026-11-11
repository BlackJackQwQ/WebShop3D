import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import PageShell from '../components/layout/PageShell';

const ROWS = [
  { id: 'h1', date: '2024-12-15', actionKey: 'history.actions.productViewed', item: 'Gaming Laptop', price: '$1,299.99', type: 'activity' },
  { id: 'h2', date: '2024-12-10', actionKey: 'history.actions.orderPlaced', item: 'Wireless Mouse', price: '$29.99', type: 'order' },
  { id: 'h3', date: '2024-12-02', actionKey: 'history.actions.addedToWishlist', item: 'Mechanical Keyboard', price: '—', type: 'activity' },
  { id: 'h4', date: '2024-11-25', actionKey: 'history.actions.orderDelivered', item: 'Smartphone', price: '$799.00', type: 'order' },
];

const FILTERS = [
  { id: 'all', labelKey: 'history.allActivity' },
  { id: 'order', labelKey: 'history.orders' },
  { id: 'activity', labelKey: 'history.browsing' },
];

export default function HistoryPage() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';
  const [filter, setFilter] = useState('all');

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';

  const rows = filter === 'all' ? ROWS : ROWS.filter(row => row.type === filter);
  const orderTotal = ROWS
    .filter(row => row.type === 'order')
    .reduce((sum, row) => sum + Number(row.price.replace(/[^0-9.]/g, '')), 0);

  const summaries = [
    [t('history.events'), String(ROWS.length)],
    [t('history.orders'), String(ROWS.filter(row => row.type === 'order').length)],
    [t('history.orderValue'), `$${orderTotal.toFixed(2)}`],
    [t('history.wishlistSaves'), '1'],
  ];

  return (
    <PageShell
      eyebrow={t('history.eyebrow')}
      title={t('history.title')}
      subtitle={t('history.subtitle')}
      actions={
        <Link to="/catalog" className="btn-secondary" style={{ fontSize: '0.85rem', padding: '0.5rem 0.9rem', color: fg, borderColor: border }}>
          {t('history.browseCatalog')}
        </Link>
      }
    >
      <div className="history-summary">
        {summaries.map(([label, value]) => (
          <div
            key={label}
            className="panel"
            style={{
              backgroundColor: isDark ? '#1e293b' : '#ffffff',
              borderColor: border,
              padding: '1rem 1.1rem',
            }}
          >
            <span style={{ display: 'block', fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', color: muted }}>
              {label}
            </span>
            <strong style={{ display: 'block', marginTop: '0.2rem', fontSize: '1.35rem', color: fg }}>
              {value}
            </strong>
          </div>
        ))}
      </div>

      <section
        className="panel history-panel"
        style={{ backgroundColor: isDark ? '#1e293b' : '#ffffff', borderColor: border }}
      >
        <div className="history-toolbar">
          <div className="history-filters" role="group" aria-label={t('history.filterAria')}>
            {FILTERS.map(item => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  aria-pressed={active}
                  className="history-filter"
                  style={{
                    borderColor: active ? (isDark ? '#38bdf8' : '#0ea5e9') : border,
                    backgroundColor: active ? (isDark ? '#0c4a6e' : '#e0f2fe') : 'transparent',
                    color: active ? (isDark ? '#7dd3fc' : '#0369a1') : fg,
                  }}
                >
                  {t(item.labelKey)}
                </button>
              );
            })}
          </div>
          <span style={{ fontSize: '0.8rem', color: muted }}>
            {t('history.count', { shown: rows.length, total: ROWS.length })}
          </span>
        </div>

        <div className="history-table">
          <div className="history-head" style={{ color: muted, borderColor: border }}>
            <span>{t('history.date')}</span>
            <span>{t('history.activity')}</span>
            <span style={{ textAlign: 'right' }}>{t('history.amount')}</span>
          </div>

          {rows.length === 0 ? (
            <div style={{ padding: '2rem 1.25rem', textAlign: 'center', color: muted, fontSize: '0.9rem' }}>
              {t('history.empty')}
            </div>
          ) : (
            rows.map(row => (
              <div
                key={row.id}
                className="history-row"
                style={{ borderColor: border }}
              >
                <span className="history-date" style={{ fontSize: '0.82rem', color: muted }}>
                  {row.date}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.9rem', color: fg, fontWeight: 600 }}>
                    {t(row.actionKey)}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: muted, marginTop: '0.1rem' }}>
                    {row.item}
                  </div>
                </div>
                <span style={{ fontSize: '0.9rem', color: isDark ? '#38bdf8' : '#0ea5e9', fontWeight: 600, textAlign: 'right' }}>
                  {row.price}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </PageShell>
  );
}
