import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import { productApi, accountApi, orderApi } from '../api/client';
import { formatPrice } from '../data/catalog';
import { useLiveEvents } from '../hooks/liveEvents';
import { useCategories } from '../categories/CategoryContext';
import PageShell from '../components/layout/PageShell';
import { buildWorkspacePlan } from '../admin/workspacePlan';
import OverviewPanel from '../components/admin/OverviewPanel';
import ProductsPanel from '../components/admin/ProductsPanel';
import CategoriesPanel from '../components/admin/CategoriesPanel';
import OrdersPanel from '../components/admin/OrdersPanel';
import AccountsPanel from '../components/admin/AccountsPanel';
import DiscountsPanel from '../components/admin/DiscountsPanel';
import VouchersPanel from '../components/admin/VouchersPanel';
import WalletsPanel from '../components/admin/WalletsPanel';
import CreditsPanel from '../components/admin/CreditsPanel';
import MembershipPanel from '../components/admin/MembershipPanel';

export default function AdminPage() {
  const { theme } = useTheme();
  const { t, roleLabel } = useLanguage();
  const { user, ready } = useAuth();
  const { reload: reloadCategories } = useCategories();
  const isDark = theme === 'dark';

  const plan = useMemo(() => (user ? buildWorkspacePlan(user.role, t) : null), [user, t]);

  const [active, setActive] = useState('overview');
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [accounts, setAccounts] = useState([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [notice, setNotice] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [productFocus, setProductFocus] = useState({ category: '', search: '', nonce: 0 });

  const canViewProducts = Boolean(plan?.capabilities.viewDashboard || plan?.capabilities.manageProducts);
  const canManageOrders = Boolean(plan?.capabilities.manageOrders);
  const canManageAccounts = Boolean(plan?.capabilities.manageAccounts);
  const canManageDiscounts = Boolean(plan?.capabilities.manageDiscounts);
  const canManageVouchers = Boolean(plan?.capabilities.manageVouchers);
  const canManageWallet = Boolean(plan?.capabilities.manageWallet);
  const canManageCredits = Boolean(plan?.capabilities.manageCredits);
  const canManageMembership = Boolean(plan?.capabilities.manageMembership);

  const palette = {
    isDark,
    fg: 'var(--text)',
    muted: 'var(--text-muted)',
    border: 'var(--border)',
    panelBg: 'var(--surface)',
    insetBg: 'var(--bg)',
    accent: 'var(--accent)',
  };

  const activeSection = plan?.sections.some(section => section.id === active)
    ? active
    : plan?.defaultSection || 'overview';

  const loadProducts = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setProductsLoading(true);
    try {
      const data = await productApi.list({ limit: 100 });
      setProducts(data.items || []);
      setLastUpdated(Date.now());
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

  const loadOrders = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setOrdersLoading(true);
    try {
      const data = await orderApi.adminList({ limit: 100 });
      setOrders(data.items || []);
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to load orders.' });
    } finally {
      if (!silent) setOrdersLoading(false);
    }
  }, []);

  const handleLiveEvent = useCallback((event) => {
    if (event.type === 'order.created') {
      setNotice({
        type: 'success',
        text: t('live.adminNewOrder', {
          code: event.code || '',
          total: formatPrice(event.total || 0),
        }),
      });
      loadOrders({ silent: true });
    } else if (event.type === 'deal.changed') {
      setNotice({ type: 'success', text: t('live.dealUpdated') });
    } else if (event.type === 'product.updated') {
      loadProducts({ silent: true });
    }
  }, [t, loadOrders, loadProducts]);

  useLiveEvents(handleLiveEvent);

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    try {
      const jobs = [reloadCategories()];
      if (canViewProducts) jobs.push(loadProducts({ silent: true }));
      if (canManageOrders) jobs.push(loadOrders({ silent: true }));
      if (canManageAccounts) jobs.push(loadAccounts({ silent: true }));
      await Promise.all(jobs);
    } finally {
      setRefreshing(false);
    }
  }, [canViewProducts, canManageOrders, canManageAccounts, loadProducts, loadOrders, loadAccounts, reloadCategories]);

  const focusProducts = useCallback((focus = {}) => {
    setProductFocus(current => ({
      category: focus.category || '',
      search: focus.search || '',
      nonce: current.nonce + 1,
    }));
    setActive('products');
  }, []);

  useEffect(() => {
    if (!canViewProducts) return;
    loadProducts();
  }, [canViewProducts, loadProducts]);

  useEffect(() => {
    if (!canManageOrders) return;
    loadOrders();
  }, [canManageOrders, loadOrders]);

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
            style={{ background: palette.accent, color: 'var(--on-accent)' }}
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
        <div className="workspace-head-actions">
          <button
            type="button"
            className="btn-secondary workspace-refresh"
            onClick={refreshAll}
            disabled={refreshing}
            style={{ color: palette.fg, borderColor: palette.border }}
          >
            <span
              aria-hidden="true"
              className={`workspace-refresh-icon${refreshing ? ' is-spinning' : ''}`}
            >
              ↻
            </span>
            {refreshing ? t('workspace.refreshing') : t('workspace.refresh')}
          </button>
          <span
            className="workspace-role-chip"
            style={{ backgroundColor: 'var(--border)', color: palette.muted }}
          >
            {roleLabel(plan.role)}
          </span>
        </div>
      }
    >
      {notice && (
        <div
          className="workspace-notice"
          style={{
            backgroundColor:
              notice.type === 'success'
                ? 'var(--success-soft)'
                : 'var(--danger-soft)',
            color:
              notice.type === 'success'
                ? 'var(--success)'
                : 'var(--danger)',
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
            <div className="workspace-side-links">
              <Link
                to="/catalog"
                className="workspace-side-link"
                style={{ color: palette.accent }}
              >
                {t('workspace.viewStorefront')}
              </Link>
              <Link
                to="/"
                className="workspace-side-link"
                style={{ color: palette.muted }}
              >
                {t('workspace.backHome')}
              </Link>
            </div>
          </div>
        </aside>

        <div className="workspace-main">
          {activeSection === 'overview' && (
            <OverviewPanel
              palette={palette}
              plan={plan}
              products={products}
              loading={productsLoading}
              orders={orders}
              accountCount={canManageAccounts && !accountsLoading ? accounts.length : null}
              activeAccountCount={
                canManageAccounts && !accountsLoading
                  ? accounts.filter(account => account.is_active).length
                  : null
              }
              updatedAt={lastUpdated}
              onNavigate={setActive}
              onFocusCategory={focusProducts}
            />
          )}

          {activeSection === 'products' && (
            <ProductsPanel
              palette={palette}
              products={products}
              loading={productsLoading}
              focus={productFocus}
              onRefresh={loadProducts}
              onNotice={setNotice}
              onManageCategories={() => setActive('categories')}
            />
          )}

          {activeSection === 'categories' && (
            <CategoriesPanel
              palette={palette}
              onNotice={setNotice}
              onRefresh={loadProducts}
              onFocusProducts={focusProducts}
            />
          )}

          {activeSection === 'orders' && canManageOrders && (
            <OrdersPanel
              palette={palette}
              orders={orders}
              loading={ordersLoading}
              onReload={loadOrders}
              notify={(type, text) => setNotice({ type, text })}
            />
          )}

          {activeSection === 'discounts' && canManageDiscounts && (
            <DiscountsPanel
              palette={palette}
              onNotice={(type, text) => setNotice({ type, text })}
            />
          )}

          {activeSection === 'vouchers' && canManageVouchers && (
            <VouchersPanel
              palette={palette}
              onNotice={(type, text) => setNotice({ type, text })}
            />
          )}

          {activeSection === 'wallet' && canManageWallet && (
            <WalletsPanel
              palette={palette}
              onNotice={(type, text) => setNotice({ type, text })}
            />
          )}

          {activeSection === 'credits' && canManageCredits && (
            <CreditsPanel
              palette={palette}
              onNotice={(type, text) => setNotice({ type, text })}
            />
          )}

          {activeSection === 'membership' && canManageMembership && (
            <MembershipPanel
              palette={palette}
              onNotice={(type, text) => setNotice({ type, text })}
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
