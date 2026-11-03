import { Link } from 'react-router-dom';

function StatCard({ label, value, palette }) {
  return (
    <div
      className="panel overview-stat"
      style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
    >
      <span className="overview-stat-label" style={{ color: palette.muted }}>
        {label}
      </span>
      <strong className="overview-stat-value" style={{ color: palette.fg }}>
        {value}
      </strong>
    </div>
  );
}

export default function OverviewPanel({
  palette,
  plan,
  products = [],
  loading = false,
  accountCount = null,
  onNavigate,
}) {
  const categories = new Set(products.map(p => p.category).filter(Boolean));
  const totalValue = products.reduce((sum, p) => sum + (Number(p.price) || 0), 0);
  const averagePrice = products.length ? totalValue / products.length : 0;

  const stats = [
    ['Products', loading ? '—' : String(products.length)],
    ['Categories', loading ? '—' : String(categories.size)],
    ['Avg. price', loading ? '—' : `$${averagePrice.toFixed(2)}`],
    ['Catalogue value', loading ? '—' : `$${totalValue.toFixed(2)}`],
  ];

  if (accountCount !== null) {
    stats.push(['Accounts', String(accountCount)]);
  }

  const capabilities = [
    ['viewDashboard', 'View dashboard', 'Access the workspace overview.'],
    ['manageProducts', 'Manage products', 'Edit catalogue names, prices, categories and images.'],
    ['manageAccounts', 'Manage accounts', 'Change roles and activate or deactivate accounts.'],
  ];

  const quickActions = [
    plan.capabilities.manageProducts && { id: 'products', label: 'Manage products' },
    plan.capabilities.manageAccounts && { id: 'accounts', label: 'Manage accounts' },
  ].filter(Boolean);

  return (
    <div className="overview-panel">
      <section
        className="panel overview-summary"
        style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
      >
        <div className="panel-head">
          <div>
            <h2 className="panel-title" style={{ color: palette.fg }}>
              Workspace plan
            </h2>
            <p className="overview-copy" style={{ color: palette.muted }}>
              {plan.summary}
            </p>
          </div>
          <span
            className="workspace-role-chip"
            style={{
              backgroundColor: palette.isDark ? '#334155' : '#e2e8f0',
              color: palette.isDark ? '#94a3b8' : '#475569',
            }}
          >
            {plan.role}
          </span>
        </div>

        {quickActions.length > 0 && (
          <div className="overview-actions">
            {quickActions.map(action => (
              <button
                key={action.id}
                type="button"
                className="btn-primary"
                onClick={() => onNavigate?.(action.id)}
              >
                {action.label}
              </button>
            ))}
            <Link
              to="/catalog"
              className="btn-secondary"
              style={{ color: palette.fg, borderColor: palette.border }}
            >
              View catalog
            </Link>
          </div>
        )}
      </section>

      <div className="overview-grid">
        {stats.map(([label, value]) => (
          <StatCard key={label} label={label} value={value} palette={palette} />
        ))}
      </div>

      <div className="overview-split">
        <section
          className="panel"
          style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
        >
          <h2 className="panel-title" style={{ color: palette.fg }}>
            Capabilities
          </h2>
          <ul className="capability-list">
            {capabilities.map(([key, label, description]) => {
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
                      {label}
                    </span>
                    <span className="capability-desc" style={{ color: palette.muted }}>
                      {description}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <section
          className="panel"
          style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
        >
          <div className="panel-head">
            <h2 className="panel-title" style={{ color: palette.fg }}>
              Latest products
            </h2>
            <Link
              to="/catalog"
              className="btn-secondary overview-link"
              style={{ color: palette.fg, borderColor: palette.border }}
            >
              Open
            </Link>
          </div>

          {loading ? (
            <div className="overview-recent" aria-label="Loading products">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="overview-recent-row">
                  <span className="admin-skeleton" style={{ width: '60%' }} />
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <p className="overview-empty" style={{ color: palette.muted }}>
              No products in the catalogue yet.
            </p>
          ) : (
            <ul className="overview-recent">
              {products.slice(0, 5).map(product => (
                <li
                  key={product.id}
                  className="overview-recent-row"
                  style={{ borderColor: palette.border }}
                >
                  <span className="overview-recent-name" style={{ color: palette.fg }}>
                    {product.name}
                  </span>
                  <span className="overview-recent-meta" style={{ color: palette.muted }}>
                    {product.category || 'Uncategorised'}
                  </span>
                  <span className="overview-recent-price" style={{ color: palette.accent }}>
                    ${product.price}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
