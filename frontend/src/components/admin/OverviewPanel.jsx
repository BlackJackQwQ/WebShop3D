import { Link } from 'react-router-dom';
import { useLanguage } from '../../i18n/LanguageContext';
import { useCategories } from '../../categories/CategoryContext';
import { formatPrice } from '../../data/catalog';

const STAT_TONES = {
  accent: '#0ea5e9',
  sale: '#22c55e',
  spotlight: '#f59e0b',
  rating: '#a855f7',
  sold: '#6366f1',
};

function StatCard({ label, value, hint, icon, tone = 'accent', palette }) {
  const color = palette.isDark
    ? { ...STAT_TONES, accent: '#38bdf8' }[tone] || palette.accent
    : STAT_TONES[tone] || palette.accent;

  return (
    <div
      className="panel overview-stat"
      style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
    >
      <div className="overview-stat-top">
        <span
          className="overview-stat-icon"
          aria-hidden="true"
          style={{
            color,
            backgroundColor: palette.isDark
              ? 'rgba(148, 163, 184, 0.14)'
              : 'rgba(148, 163, 184, 0.16)',
          }}
        >
          {icon}
        </span>
        <span className="overview-stat-label" style={{ color: palette.muted }}>
          {label}
        </span>
      </div>
      <strong className="overview-stat-value" style={{ color: palette.fg }}>
        {value}
      </strong>
      {hint && (
        <span className="overview-stat-hint" style={{ color: palette.muted }}>
          {hint}
        </span>
      )}
    </div>
  );
}

export default function OverviewPanel({
  palette,
  plan,
  products = [],
  orders = [],
  loading = false,
  accountCount = null,
  activeAccountCount = null,
  updatedAt = null,
  onNavigate,
  onFocusCategory,
}) {
  const { t, language, roleLabel } = useLanguage();
  const { categories, label: categoryLabel } = useCategories();
  const locale = language === 'vi' ? 'vi-VN' : 'en-US';

  const totalValue = products.reduce((sum, p) => sum + (Number(p.price) || 0), 0);
  const averagePrice = products.length ? totalValue / products.length : 0;
  const onSaleCount = products.filter(
    p => Number(p.compare_at_price) > Number(p.price)
  ).length;
  const featuredCount = products.filter(p => Boolean(Number(p.is_featured))).length;
  const soldTotal = products.reduce((sum, p) => sum + (Number(p.sales_count) || 0), 0);
  const reviewTotal = products.reduce((sum, p) => sum + (Number(p.review_count) || 0), 0);

  const ratings = products.map(p => Number(p.rating)).filter(value => value > 0);
  const averageRating = ratings.length
    ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length
    : null;

  const categoryRows = (() => {
    const counts = new Map();
    products.forEach(product => {
      const name = product.category || t('overview.uncategorised');
      counts.set(name, (counts.get(name) || 0) + 1);
    });
    return [...counts.entries()]
      .map(([name, count]) => ({
        name,
        count,
        share: products.length ? (count / products.length) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count);
  })();

  const topSellers = [...products]
    .sort((a, b) => (Number(b.sales_count) || 0) - (Number(a.sales_count) || 0))
    .slice(0, 5);

  const recentAdditions = [...products]
    .sort((a, b) => {
      const left = new Date(String(b.created_at || '').replace(' ', 'T')).getTime();
      const right = new Date(String(a.created_at || '').replace(' ', 'T')).getTime();
      return (Number.isFinite(left) ? left : 0) - (Number.isFinite(right) ? right : 0);
    })
    .slice(0, 5);

  const formatDate = value => {
    if (!value) return '—';
    const date = new Date(String(value).replace(' ', 'T'));
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(date);
  };

  const updatedLabel = updatedAt
    ? new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(
        new Date(updatedAt)
      )
    : null;

  const stats = [
    {
      id: 'products',
      label: t('overview.products'),
      value: loading ? '—' : String(products.length),
      hint: t('overview.productsHint', { count: categoryRows.length }),
      icon: '▣',
      tone: 'accent',
    },
    {
      id: 'sale',
      label: t('overview.onSale'),
      value: loading ? '—' : String(onSaleCount),
      hint: t('overview.onSaleHint', { count: onSaleCount }),
      icon: '%',
      tone: 'sale',
    },
    {
      id: 'featured',
      label: t('overview.featured'),
      value: loading ? '—' : String(featuredCount),
      hint: t('overview.featuredHint', { count: featuredCount }),
      icon: '★',
      tone: 'spotlight',
    },
    {
      id: 'avgPrice',
      label: t('overview.avgPrice'),
      value: loading ? '—' : formatPrice(averagePrice, language),
      hint: t('overview.avgPriceHint'),
      icon: '$',
      tone: 'accent',
    },
    {
      id: 'catalogue',
      label: t('overview.catalogueValue'),
      value: loading ? '—' : formatPrice(totalValue, language),
      hint: t('overview.catalogueHint'),
      icon: '∑',
      tone: 'accent',
    },
    {
      id: 'sold',
      label: t('overview.unitsSold'),
      value: loading ? '—' : soldTotal.toLocaleString(locale),
      hint: t('overview.unitsSoldHint'),
      icon: '⇪',
      tone: 'sold',
    },
    {
      id: 'rating',
      label: t('overview.avgRating'),
      value: loading || averageRating === null ? '—' : averageRating.toFixed(1),
      hint: t('overview.ratingHint', { count: reviewTotal.toLocaleString(locale) }),
      icon: '☆',
      tone: 'rating',
    },
  ];

  if (accountCount !== null) {
    stats.push({
      id: 'accounts',
      label: t('overview.accounts'),
      value: String(accountCount),
      hint:
        activeAccountCount !== null
          ? t('overview.activeAccountsHint', {
              active: activeAccountCount,
              total: accountCount,
            })
          : t('overview.accountsHint'),
      icon: '◎',
      tone: 'sold',
    });
  }

  const capabilities = [
    ['viewDashboard', 'overview.capabilitiesList.viewDashboard'],
    ['manageProducts', 'overview.capabilitiesList.manageProducts'],
    ['manageCategories', 'overview.capabilitiesList.manageCategories'],
    ['manageAccounts', 'overview.capabilitiesList.manageAccounts'],
  ];

  const quickActions = [
    plan.capabilities.manageProducts && {
      id: 'products',
      label: t('overview.manageProducts'),
      icon: '▣',
    },
    plan.capabilities.manageCategories && {
      id: 'categories',
      label: t('overview.manageCategories'),
      icon: '▤',
    },
    plan.capabilities.manageOrders && {
      id: 'orders',
      label: language === 'vi' ? 'Quản lý đơn hàng' : 'Manage orders',
      icon: '◫',
    },
    plan.capabilities.manageAccounts && {
      id: 'accounts',
      label: t('overview.manageAccounts'),
      icon: '◎',
    },
  ].filter(Boolean);

  const hasProducts = !loading && products.length > 0;

  return (
    <div className="overview-panel">
      <section
        className="panel overview-hero"
        style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
      >
        <div className="overview-hero-main">
          <span className="overview-eyebrow" style={{ color: palette.accent }}>
            {t('overview.plan')}
          </span>
          <p className="overview-copy" style={{ color: palette.muted }}>
            {plan.summary}
          </p>
          <div className="overview-meta">
            <span
              className="overview-meta-chip"
              style={{ backgroundColor: palette.insetBg, borderColor: palette.border, color: palette.muted }}
            >
              <strong style={{ color: palette.fg }}>{loading ? '—' : products.length}</strong>{' '}
              {t('overview.products').toLowerCase()}
            </span>
            <span
              className="overview-meta-chip"
              style={{ backgroundColor: palette.insetBg, borderColor: palette.border, color: palette.muted }}
            >
              <strong style={{ color: palette.fg }}>{loading ? '—' : categories.length}</strong>{' '}
              {t('overview.categories').toLowerCase()}
            </span>
            <span
              className="overview-meta-chip"
              style={{ backgroundColor: palette.insetBg, borderColor: palette.border, color: palette.muted }}
            >
              <strong style={{ color: palette.fg }}>{orders.length}</strong>{' '}
              {language === 'vi' ? 'đơn hàng' : 'orders'}
              {orders.filter(o => o.status === 'pending').length > 0 && (
                <> ({orders.filter(o => o.status === 'pending').length} {language === 'vi' ? 'chờ xử lý' : 'pending'})</>
              )}
            </span>
            <span
              className="overview-meta-chip"
              style={{ backgroundColor: palette.insetBg, borderColor: palette.border, color: palette.muted }}
            >
              <strong style={{ color: palette.fg }}>
                {formatPrice(orders.filter(o => o.status !== 'cancelled').reduce((sum, o) => sum + (Number(o.total) || 0), 0), language)}
              </strong>{' '}
              {language === 'vi' ? 'doanh thu' : 'revenue'}
            </span>
            {updatedLabel && (
              <span className="overview-meta-text" style={{ color: palette.muted }}>
                {t('overview.updatedAt', { time: updatedLabel })}
              </span>
            )}
          </div>
        </div>

        <div className="overview-hero-side">
          <span
            className="workspace-role-chip"
            style={{
              backgroundColor: palette.isDark ? '#334155' : '#e2e8f0',
              color: palette.isDark ? '#94a3b8' : '#475569',
            }}
          >
            {roleLabel(plan.role)}
          </span>
          <div className="overview-actions">
            {quickActions.map(action => (
              <button
                key={action.id}
                type="button"
                className="btn-primary overview-action"
                onClick={() =>
                  action.id === 'products' && onFocusCategory
                    ? onFocusCategory({})
                    : onNavigate?.(action.id)
                }
              >
                <span aria-hidden="true">{action.icon}</span>
                {action.label}
              </button>
            ))}
          </div>
          <Link
            to="/catalog"
            className="overview-catalog-link"
            style={{ color: palette.accent }}
          >
            {t('overview.viewCatalog')} →
          </Link>
        </div>
      </section>

      <div className="overview-grid">
        {stats.map(stat => (
          <StatCard key={stat.id} {...stat} palette={palette} />
        ))}
      </div>

      <div className="overview-split">
        <section
          className="panel overview-section"
          style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
        >
          <div className="panel-head overview-panel-head">
            <div>
              <h2 className="panel-title" style={{ color: palette.fg }}>
                {t('overview.categoryBreakdown')}
              </h2>
              <p className="overview-section-sub" style={{ color: palette.muted }}>
                {t('overview.categoryBreakdownHint')}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="overview-bars" aria-label={t('overview.loadingProducts')}>
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="overview-bar-row overview-bar-row--skeleton">
                  <span className="admin-skeleton" style={{ maxWidth: '45%' }} />
                  <span className="admin-skeleton" style={{ width: '100%' }} />
                  <span className="admin-skeleton" style={{ maxWidth: '1.5rem' }} />
                </div>
              ))}
            </div>
          ) : categoryRows.length === 0 ? (
            <p className="overview-empty" style={{ color: palette.muted }}>
              {t('overview.noData')}
            </p>
          ) : (
            <div className="overview-bars">
              {categoryRows.map(row => {
                const known = categories.some(category => category.name_en === row.name);
                return (
                  <button
                    key={row.name}
                    type="button"
                    className="overview-bar-row"
                    onClick={() => known && onFocusCategory?.({ category: row.name })}
                    disabled={!known}
                    style={{ color: palette.fg }}
                  >
                    <span className="overview-bar-label">
                      {known ? categoryLabel(row.name) : row.name}
                    </span>
                    <span
                      className="overview-bar-track"
                      style={{ backgroundColor: palette.insetBg, borderColor: palette.border }}
                    >
                      <span
                        className="overview-bar-fill"
                        style={{
                          width: `${Math.max(row.share, 2)}%`,
                          backgroundColor: palette.accent,
                        }}
                      />
                    </span>
                    <span className="overview-bar-count" style={{ color: palette.muted }}>
                      {row.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section
          className="panel overview-section"
          style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
        >
          <div className="panel-head overview-panel-head">
            <div>
              <h2 className="panel-title" style={{ color: palette.fg }}>
                {t('overview.topSellers')}
              </h2>
              <p className="overview-section-sub" style={{ color: palette.muted }}>
                {t('overview.topSellersHint')}
              </p>
            </div>
            <button
              type="button"
              className="btn-secondary overview-link"
              onClick={() => onFocusCategory?.({})}
              style={{ color: palette.fg, borderColor: palette.border }}
            >
              {t('overview.open')}
            </button>
          </div>

          {loading ? (
            <div className="overview-sellers" aria-label={t('overview.loadingProducts')}>
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="overview-seller-row">
                  <span className="admin-skeleton" style={{ maxWidth: '60%' }} />
                </div>
              ))}
            </div>
          ) : topSellers.length === 0 ? (
            <p className="overview-empty" style={{ color: palette.muted }}>
              {t('overview.empty')}
            </p>
          ) : (
            <ol className="overview-sellers">
              {topSellers.map((product, index) => (
                <li key={product.id}>
                  <button
                    type="button"
                    className="overview-seller-row"
                    onClick={() => onFocusCategory?.({ search: product.name })}
                    style={{ color: palette.fg }}
                  >
                    <span
                      className="overview-rank"
                      style={{
                        color: index < 3 ? palette.accent : palette.muted,
                        backgroundColor: palette.insetBg,
                        borderColor: palette.border,
                      }}
                      aria-hidden="true"
                    >
                      {index + 1}
                    </span>
                    <span className="overview-seller-text">
                      <span className="overview-seller-name">{product.name}</span>
                      <span className="overview-seller-meta" style={{ color: palette.muted }}>
                        {t('overview.units', {
                          count: (Number(product.sales_count) || 0).toLocaleString(locale),
                        })}
                      </span>
                    </span>
                    <span className="overview-seller-price" style={{ color: palette.accent }}>
                      {formatPrice(product.price, language)}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <div className="overview-split">
        <section
          className="panel overview-section"
          style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
        >
          <div className="panel-head overview-panel-head">
            <div>
              <h2 className="panel-title" style={{ color: palette.fg }}>
                {t('overview.recentAdditions')}
              </h2>
              <p className="overview-section-sub" style={{ color: palette.muted }}>
                {t('overview.recentAdditionsHint')}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="overview-recent" aria-label={t('overview.loadingProducts')}>
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="overview-recent-row">
                  <span className="admin-skeleton" style={{ width: '60%' }} />
                </div>
              ))}
            </div>
          ) : recentAdditions.length === 0 ? (
            <p className="overview-empty" style={{ color: palette.muted }}>
              {t('overview.empty')}
            </p>
          ) : (
            <ul className="overview-recent">
              {recentAdditions.map(product => (
                <li key={product.id}>
                  <button
                    type="button"
                    className="overview-recent-row"
                    onClick={() => onFocusCategory?.({ search: product.name })}
                    style={{ borderColor: palette.border, color: palette.fg }}
                  >
                    <span className="overview-recent-name">{product.name}</span>
                    <span className="overview-recent-meta" style={{ color: palette.muted }}>
                      {product.category
                        ? categoryLabel(product.category)
                        : t('overview.uncategorised')}
                    </span>
                    <span className="overview-recent-date" style={{ color: palette.muted }}>
                      {formatDate(product.created_at)}
                    </span>
                    <span className="overview-recent-price" style={{ color: palette.accent }}>
                      {formatPrice(product.price, language)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          className="panel overview-section"
          style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
        >
          <div className="panel-head overview-panel-head">
            <div>
              <h2 className="panel-title" style={{ color: palette.fg }}>
                {t('overview.capabilities')}
              </h2>
              <p className="overview-section-sub" style={{ color: palette.muted }}>
                {t('overview.capabilitiesHint')}
              </p>
            </div>
          </div>
          <ul className="capability-list">
            {capabilities.map(([key, copyKey]) => {
              const enabled = Boolean(plan.capabilities[key]);
              return (
                <li key={key} className="capability-item">
                  <span
                    className="capability-dot"
                    aria-hidden="true"
                    style={{
                      backgroundColor: enabled ? palette.accent : 'transparent',
                      borderColor: enabled ? palette.accent : palette.border,
                    }}
                  >
                    {enabled ? '✓' : ''}
                  </span>
                  <span className="capability-text">
                    <span
                      className="capability-label"
                      style={{ color: enabled ? palette.fg : palette.muted }}
                    >
                      {t(`${copyKey}.label`)}
                    </span>
                    <span className="capability-desc" style={{ color: palette.muted }}>
                      {t(`${copyKey}.description`)}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>

          {hasProducts && (
            <div
              className="overview-catalogue-note"
              style={{ backgroundColor: palette.insetBg, borderColor: palette.border }}
            >
              <span style={{ color: palette.muted }}>{t('overview.snapshotNote')}</span>
              <Link to="/catalog" style={{ color: palette.accent }}>
                {t('overview.viewCatalog')} →
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
