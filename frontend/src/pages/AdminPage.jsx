import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import { productApi, accountApi } from '../api/client';
import PageShell from '../components/layout/PageShell';
import { buildWorkspacePlan } from '../admin/workspacePlan';
import OverviewPanel from '../components/admin/OverviewPanel';
import ProductsPanel from '../components/admin/ProductsPanel';
import AccountsPanel from '../components/admin/AccountsPanel';

export default function AdminPage() {
  const { theme } = useTheme();
  const { t, roleLabel } = useLanguage();
  const { user, ready } = useAuth();
  const isDark = theme === 'dark';

  const plan = useMemo(() => (user ? buildWorkspacePlan(user.role, t) : null), [user, t]);

  const [active, setActive] = useState('overview');
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [accounts, setAccounts] = useState([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [notice, setNotice] = useState(null);

  const canViewProducts = Boolean(plan?.capabilities.viewDashboard || plan?.capabilities.manageProducts);
  const canManageAccounts = Boolean(plan?.capabilities.manageAccounts);

  const palette = {
    isDark,
    fg: isDark ? '#e2e8f0' : '#0f172a',
    muted: isDark ? '#94a3b8' : '#64748b',
    border: isDark ? '#334155' : '#e2e8f0',
    panelBg: isDark ? '#1e293b' : '#ffffff',
    insetBg: isDark ? '#0f172a' : '#f8fafc',
    accent: isDark ? '#38bdf8' : '#0ea5e9',
  };

  const activeSection = plan?.sections.some(section => section.id === active)
    ? active
    : plan?.defaultSection || 'overview';

  const loadProducts = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setProductsLoading(true);
    try {
      const data = await productApi.list({ limit: 50 });
      setProducts(data.items || []);
    } catch (err) {
      setNotice({ type: 'error', text: err.message || t('workspace.loadProductsFailed') });
    } finally {
      if (!silent) setProductsLoading(false);
    }
  }, [t]);

  const loadAccounts = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setAccountsLoading(true);
    try {
      const data = await accountApi.list();
      setAccounts(data.items || []);
    } catch (err) {
      setNotice({ type: 'error', text: err.message || t('workspace.loadAccountsFailed') });
    } finally {
      if (!silent) setAccountsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (!canViewProducts) return;
    loadProducts();
  }, [canViewProducts, loadProducts]);

  useEffect(() => {
    if (!canManageAccounts) return;
    loadAccounts();
  }, [canManageAccounts, loadAccounts]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 3000);
    return () => clearTimeout(timer);
  }, [notice]);

  if (!ready) {
    return (
      <PageShell wide>
        <div
          className="state-panel panel"
          style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
        >
          <h2 style={{ margin: '0 0 0.35rem', color: palette.fg }}>{t('workspace.checking')}</h2>
          <p style={{ margin: 0, color: palette.muted }}>
            {t('workspace.checkingSub')}
          </p>
        </div>
      </PageShell>
    );
  }

  if (!user) {
    return (
      <PageShell wide>
        <div
          className="state-panel panel"
          style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
        >
          <h2 style={{ margin: '0 0 0.35rem', color: palette.fg }}>{t('workspace.signInRequired')}</h2>
          <p style={{ margin: '0 0 1rem', color: palette.muted }}>
            {t('workspace.signInSub')}
          </p>
          <Link
            to="/login"
            className="btn-primary"
            style={{ background: palette.accent, color: '#ffffff' }}
          >
            {t('workspace.logIn')}
          </Link>
        </div>
      </PageShell>
    );
  }

  if (!plan) {
    return (
      <PageShell wide>
        <div
          className="state-panel panel"
          style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
        >
          <h2 style={{ margin: '0 0 0.35rem', color: palette.fg }}>{t('workspace.restricted')}</h2>
          <p style={{ margin: '0 0 0.5rem', color: palette.muted }}>
            {t('workspace.restrictedRole', { role: roleLabel(user.role) })}
          </p>
          <p style={{ margin: '0 0 1rem', color: palette.muted }}>
            {t('workspace.restrictedOnly')}
          </p>
          <Link
            to="/"
            className="btn-secondary"
            style={{ color: palette.fg, borderColor: palette.border }}
          >
            {t('workspace.backHome')}
          </Link>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell
      wide
      eyebrow={plan.eyebrow}
      title={plan.title}
      subtitle={plan.subtitle}
      actions={
        <span className="workspace-role-chip" style={{ backgroundColor: palette.isDark ? '#334155' : '#e2e8f0', color: palette.muted }}>
          {roleLabel(plan.role)}
        </span>
      }
    >
      {notice && (
        <div
          className="workspace-notice"
          style={{
            backgroundColor:
              notice.type === 'success'
                ? palette.isDark
                  ? '#064e3b'
                  : '#dcfce7'
                : palette.isDark
                  ? '#7f1d1d'
                  : '#fee2e2',
            color:
              notice.type === 'success'
                ? palette.isDark
                  ? '#6ee7b7'
                  : '#15803d'
                : palette.isDark
                  ? '#f87171'
                  : '#b91c1c',
          }}
        >
          {notice.text}
        </div>
      )}

      <div className="workspace-shell">
        <aside className="workspace-sidebar">
          <nav className="workspace-nav" aria-label={t('workspace.navAria')}>
            {plan.sections.map(section => {
              const isActive = section.id === activeSection;
              return (
                <button
                  key={section.id}
                  type="button"
                  className={`workspace-nav-item${isActive ? ' is-active' : ''}`}
                  onClick={() => setActive(section.id)}
                  aria-current={isActive ? 'page' : undefined}
                  style={{
                    backgroundColor: isActive
                      ? palette.isDark
                        ? 'rgba(56, 189, 248, 0.16)'
                        : 'rgba(14, 165, 233, 0.12)'
                      : 'transparent',
                    borderColor: isActive ? palette.accent : palette.border,
                    color: palette.fg,
                  }}
                >
                  <span className="workspace-nav-icon" aria-hidden="true" style={{ color: palette.accent }}>
                    {section.icon}
                  </span>
                  <span className="workspace-nav-text">
                    <span className="workspace-nav-label">{section.label}</span>
                    <span className="workspace-nav-desc" style={{ color: palette.muted }}>
                      {section.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div
            className="workspace-side-card"
            style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
          >
            <span className="workspace-side-label" style={{ color: palette.muted }}>
              {t('workspace.signedInAs')}
            </span>
            <strong className="workspace-side-name" style={{ color: palette.fg }}>
              {user.first_name || user.username}
            </strong>
            <span className="workspace-side-role" style={{ color: palette.accent }}>
              {t('workspace.roleWorkspace', { role: roleLabel(plan.role) })}
            </span>
          </div>
        </aside>

        <div className="workspace-main">
          {activeSection === 'overview' && (
            <OverviewPanel
              palette={palette}
              plan={plan}
              products={products}
              loading={productsLoading}
              accountCount={canManageAccounts && !accountsLoading ? accounts.length : null}
              onNavigate={setActive}
            />
          )}

          {activeSection === 'products' && (
            <ProductsPanel
              palette={palette}
              products={products}
              loading={productsLoading}
              onRefresh={loadProducts}
              onNotice={setNotice}
            />
          )}

          {activeSection === 'accounts' && canManageAccounts && (
            <AccountsPanel
              palette={palette}
              accounts={accounts}
              loading={accountsLoading}
              currentUserId={user.id}
              onRefresh={loadAccounts}
              onNotice={setNotice}
            />
          )}
        </div>
      </div>
    </PageShell>
  );
}
