import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { orderApi } from '../api/client';
import { formatPrice } from '../data/catalog';
import { useAuth } from '../auth/AuthContext';
import useDocumentTitle from '../hooks/useDocumentTitle';
import PageShell from '../components/layout/PageShell';
import LineChart from '../components/charts/LineChart';
import RangeSwitch from '../components/charts/RangeSwitch';

const FILTERS = [
  { id: 'all', labelKey: 'history.allOrders' },
  { id: 'active', labelKey: 'history.activeOrders' },
  { id: 'delivered', labelKey: 'history.deliveredOrders' },
  { id: 'cancelled', labelKey: 'history.cancelledOrders' },
];

const ACTIVE_STATUSES = new Set(['pending', 'processing', 'shipped']);

function dayLabel(day, locale, longRange) {
  if (!longRange) return String(day).slice(5);
  const date = new Date(`${day}T00:00:00`);
  if (Number.isNaN(date.getTime())) return String(day).slice(5);
  return new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit' }).format(date);
}

export default function HistoryPage() {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const isDark = theme === 'dark';
  const locale = language === 'vi' ? 'vi-VN' : 'en-US';

  useDocumentTitle(t('history.title'));

  const [filter, setFilter] = useState('all');
  const [rangeDays, setRangeDays] = useState(30);
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      setStats(null);
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    Promise.all([
      orderApi.list({ limit: 50 }).catch(() => ({ items: [] })),
      orderApi.statsByDays(rangeDays).catch(() => ({ stats: null })),
    ]).then(([listData, statsData]) => {
      if (cancelled) return;
      setOrders(Array.isArray(listData?.items) ? listData.items : []);
      setStats(statsData?.stats ?? null);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [user, rangeDays]);

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';

  const rows = useMemo(() => {
    if (filter === 'all') return orders;
    if (filter === 'active') return orders.filter(order => ACTIVE_STATUSES.has(order.status));
    return orders.filter(order => order.status === filter);
  }, [filter, orders]);

  const totals = stats?.totals ?? {
    orders: orders.length,
    spent: orders.filter(o => o.status !== 'cancelled').reduce((sum, o) => sum + Number(o.total || 0), 0),
    saved: orders.filter(o => o.status !== 'cancelled').reduce((sum, o) => sum + Number(o.discount || 0) + Number(o.shipping_discount || 0), 0),
    items: orders.reduce((sum, o) => sum + Number(o.item_count || 0), 0),
  };

  const summaries = [
    [t('history.orders'), String(totals.orders)],
    [t('history.totalSpent'), formatPrice(totals.spent, language)],
    [t('history.totalSaved'), formatPrice(totals.saved, language)],
    [t('history.itemsBought'), String(totals.items)],
  ];

  const spentPoints = (stats?.byDay ?? []).map(row => ({
    label: dayLabel(row.day, locale, rangeDays > 60),
    value: Number(row.spent || 0),
  }));
  const savedPoints = (stats?.byDay ?? []).map(row => ({
    label: dayLabel(row.day, locale, rangeDays > 60),
    value: Number(row.saved || 0),
  }));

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
              backgroundColor: 'var(--surface)',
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

      {user && stats && totals.orders > 0 && (
        <section className="panel history-panel" style={{ backgroundColor: 'var(--surface)', borderColor: border }}>
          <div style={{ padding: '0.25rem 1.25rem 1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.6rem' }}>
              <RangeSwitch value={rangeDays} onChange={setRangeDays} ariaLabel={t('analytics.daysRange')} />
            </div>
            <div className="analytics-layout">
              <div>
                <h3 className="analytics-subtitle" style={{ color: muted }}>{t('history.spentByMonth')}</h3>
                <LineChart
                  points={spentPoints}
                  formatValue={(v) => formatPrice(v, language)}
                  emptyText={t('history.empty')}
                  ariaLabel={t('history.spentByMonth')}
                />
              </div>
              <div>
                <h3 className="analytics-subtitle" style={{ color: muted }}>{t('history.savedByMonth')}</h3>
                <LineChart
                  points={savedPoints}
                  formatValue={(v) => formatPrice(v, language)}
                  emptyText={t('history.empty')}
                  color="var(--success)"
                  ariaLabel={t('history.savedByMonth')}
                />
              </div>
            </div>
          </div>
        </section>
      )}

      <section
        className="panel history-panel"
        style={{ backgroundColor: 'var(--surface)', borderColor: border }}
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
                    borderColor: active ? ('var(--accent)') : border,
                    backgroundColor: active ? ('var(--accent-soft)') : 'transparent',
                    color: active ? ('var(--link)') : fg,
                  }}
                >
                  {t(item.labelKey)}
                </button>
              );
            })}
          </div>
          <span style={{ fontSize: '0.8rem', color: muted }}>
            {t('history.count', { shown: rows.length, total: orders.length })}
          </span>
        </div>

        <div className="history-table">
          <div className="history-head" style={{ color: muted, borderColor: border }}>
            <span>{t('history.date')}</span>
            <span>{t('history.activity')}</span>
            <span style={{ textAlign: 'right' }}>{t('history.amount')}</span>
          </div>

          {loading ? (
            <div style={{ padding: '2rem 1.25rem', textAlign: 'center', color: muted, fontSize: '0.9rem' }}>
              {t('common.loading')}
            </div>
          ) : rows.length === 0 ? (
            <div style={{ padding: '2rem 1.25rem', textAlign: 'center', color: muted, fontSize: '0.9rem' }}>
              {user ? t('history.noOrdersYet') : t('history.empty')}
            </div>
          ) : (
            rows.map(order => (
              <Link
                key={order.id}
                to={`/order/${order.id}`}
                className="history-row"
                style={{ borderColor: border, textDecoration: 'none' }}
              >
                <span className="history-date" style={{ fontSize: '0.82rem', color: muted }}>
                  {String(order.created_at || '').slice(0, 10)}
                </span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.9rem', color: fg, fontWeight: 600 }}>
                    {order.code}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: muted, marginTop: '0.1rem' }}>
                    {order.status} · {t('history.orderItems', { count: order.item_count || 0 })}
                  </div>
                </div>
                <span style={{ fontSize: '0.9rem', color: 'var(--accent)', fontWeight: 600, textAlign: 'right' }}>
                  {formatPrice(order.total, language)}
                </span>
              </Link>
            ))
          )}
        </div>
      </section>
    </PageShell>
  );
}
