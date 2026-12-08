import { useMemo, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { accountApi } from '../../api/client';

const ROLES = ['user', 'admin', 'owner'];

function displayName(account) {
  const full = [account.first_name, account.last_name].filter(Boolean).join(' ').trim();
  return full || account.username;
}

function initials(account) {
  return displayName(account)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join('');
}

export default function AccountsPanel({
  palette,
  accounts = [],
  loading = false,
  currentUserId = null,
  onRefresh,
  onNotice,
}) {
  const { t, language, roleLabel } = useLanguage();
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [savingId, setSavingId] = useState(null);
  const locale = language === 'vi' ? 'vi-VN' : 'en-US';

  const counts = useMemo(() => {
    const byRole = { user: 0, admin: 0, owner: 0 };
    let active = 0;
    accounts.forEach(account => {
      if (byRole[account.role] != null) byRole[account.role] += 1;
      if (account.is_active) active += 1;
    });
    return {
      total: accounts.length,
      active,
      inactive: accounts.length - active,
      staff: byRole.admin + byRole.owner,
      byRole,
    };
  }, [accounts]);

  const filters = [
    { id: 'all', label: t('adminAccounts.filterAll'), count: counts.total },
    { id: 'user', label: roleLabel('user'), count: counts.byRole.user },
    { id: 'admin', label: roleLabel('admin'), count: counts.byRole.admin },
    { id: 'owner', label: roleLabel('owner'), count: counts.byRole.owner },
  ];

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return accounts.filter(account => {
      if (roleFilter !== 'all' && account.role !== roleFilter) return false;
      if (!needle) return true;

      const haystack = [
        account.username,
        account.email,
        account.first_name,
        account.last_name,
        account.role,
        roleLabel(account.role),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [accounts, query, roleFilter, roleLabel]);

  const formatDate = value => {
    if (!value) return null;
    const date = new Date(String(value).replace(' ', 'T'));
    if (Number.isNaN(date.getTime())) return null;
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date);
  };

  const updateAccount = async (account, patch) => {
    setSavingId(account.id);
    try {
      await accountApi.update({ id: account.id, ...patch });
      await onRefresh?.({ silent: true });
      onNotice?.({ type: 'success', text: t('adminAccounts.updated', { name: displayName(account) }) });
    } catch (err) {
      onNotice?.({ type: 'error', text: err.message || t('adminAccounts.updateFailed') });
    } finally {
      setSavingId(null);
    }
  };

  const resetFilters = () => {
    setQuery('');
    setRoleFilter('all');
  };

  const inputStyle = {
    width: '100%',
    padding: '0.45rem 0.6rem',
    borderRadius: '0.35rem',
    border: `1px solid ${palette.border}`,
    backgroundColor: palette.panelBg,
    color: palette.fg,
    fontSize: '0.85rem',
    fontFamily: 'inherit',
  };

  return (
    <section
      className="panel workspace-panel"
      style={{ backgroundColor: palette.panelBg, borderColor: palette.border }}
    >
      <div className="panel-head">
        <div>
          <h2 className="panel-title" style={{ color: palette.fg }}>
            {t('adminAccounts.title')}
          </h2>
          <p className="workspace-panel-sub" style={{ color: palette.muted }}>
            {loading
              ? t('adminAccounts.loading')
              : t('adminAccounts.count', { count: accounts.length })}
          </p>
        </div>
        <input
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder={t('adminAccounts.search')}
          aria-label={t('adminAccounts.search')}
          className="account-search"
          style={{ ...inputStyle, width: 'auto', maxWidth: '240px' }}
        />
      </div>

      <div className="admin-summary">
        {[
          [t('adminAccounts.summaryTotal'), loading ? '—' : counts.total],
          [t('adminAccounts.summaryActive'), loading ? '—' : counts.active],
          [t('adminAccounts.summaryStaff'), loading ? '—' : counts.staff],
          [t('adminAccounts.summaryInactive'), loading ? '—' : counts.inactive],
        ].map(([label, value]) => (
          <div
            key={label}
            className="admin-summary-card"
            style={{ backgroundColor: palette.insetBg, borderColor: palette.border }}
          >
            <span className="admin-summary-label" style={{ color: palette.muted }}>
              {label}
            </span>
            <strong className="admin-summary-value" style={{ color: palette.fg }}>
              {value}
            </strong>
          </div>
        ))}
      </div>

      <div className="account-toolbar">
        <div className="account-filters" role="group" aria-label={t('adminAccounts.filterAria')}>
          {filters.map(filter => {
            const isActive = roleFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                className={`account-filter${isActive ? ' is-active' : ''}`}
                aria-pressed={isActive}
                onClick={() => setRoleFilter(filter.id)}
                style={{
                  color: isActive ? palette.accent : palette.muted,
                  borderColor: isActive ? palette.accent : palette.border,
                  backgroundColor: isActive
                    ? palette.isDark
                      ? 'rgba(56, 189, 248, 0.16)'
                      : 'rgba(14, 165, 233, 0.12)'
                    : 'transparent',
                }}
              >
                {filter.label}
                <span className="account-filter-count" style={{ color: palette.muted }}>
                  {filter.count}
                </span>
              </button>
            );
          })}
        </div>
        <span className="admin-toolbar-note" style={{ color: palette.muted }}>
          {loading
            ? t('adminAccounts.loadingAccounts')
            : t('adminAccounts.showing', {
                shown: filtered.length,
                total: accounts.length,
              })}
        </span>
      </div>

      <div className="account-table">
        <div className="account-table-head" style={{ color: palette.muted, borderColor: palette.border }}>
          <span>{t('adminAccounts.account')}</span>
          <span>{t('adminAccounts.email')}</span>
          <span>{t('adminAccounts.role')}</span>
          <span style={{ textAlign: 'right' }}>{t('adminAccounts.access')}</span>
        </div>

        {loading ? (
          <div className="admin-skeleton-list" aria-label={t('adminAccounts.loadingAccounts')}>
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="account-skeleton-row">
                <span className="admin-skeleton admin-skeleton--thumb" />
                <span className="admin-skeleton" style={{ maxWidth: '55%' }} />
                <span className="admin-skeleton" style={{ maxWidth: '70%' }} />
                <span className="admin-skeleton" style={{ maxWidth: '45%' }} />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="workspace-empty" style={{ color: palette.muted }}>
            {accounts.length === 0 ? t('adminAccounts.empty') : t('adminAccounts.noMatch')}
            {accounts.length > 0 && (
              <button type="button" className="admin-empty-reset" onClick={resetFilters}>
                {t('adminAccounts.clearFilters')}
              </button>
            )}
          </div>
        ) : (
          filtered.map(account => {
            const isSelf = account.id === currentUserId;
            const busy = savingId === account.id;
            const active = Boolean(account.is_active);
            const lastLogin = formatDate(account.last_login);
            const joined = formatDate(account.created_at);

            return (
              <div
                key={account.id}
                className="account-row"
                style={{ borderColor: palette.border }}
              >
                <div className="account-person">
                  <span
                    className="account-avatar"
                    style={{
                      backgroundColor: palette.isDark ? '#334155' : '#e2e8f0',
                      color: palette.accent,
                      borderColor: palette.border,
                    }}
                    aria-hidden="true"
                  >
                    {initials(account) || '?'}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div className="account-name" style={{ color: palette.fg }}>
                      {displayName(account)}
                      {isSelf && (
                        <span className="account-you" style={{ color: palette.muted }}>
                          {t('adminAccounts.you')}
                        </span>
                      )}
                    </div>
                    <div className="account-username" style={{ color: palette.muted }}>
                      @{account.username}
                    </div>
                    <div className="account-meta" style={{ color: palette.muted }}>
                      {t('adminAccounts.lastLogin')}:{' '}
                      {lastLogin || t('adminAccounts.never')}
                    </div>
                  </div>
                </div>

                <div className="account-email-cell">
                  <span className="account-email" style={{ color: palette.muted }}>
                    {account.email}
                  </span>
                  {joined && (
                    <span className="account-meta" style={{ color: palette.muted }}>
                      {t('adminAccounts.joined', { date: joined })}
                    </span>
                  )}
                </div>

                <div className="account-role">
                  <select
                    value={account.role}
                    disabled={isSelf || busy}
                    onChange={e => updateAccount(account, { role: e.target.value })}
                    aria-label={t('adminAccounts.roleFor', { name: displayName(account) })}
                    style={inputStyle}
                  >
                    {ROLES.map(role => (
                      <option key={role} value={role}>
                        {roleLabel(role)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="account-access">
                  <span
                    className="account-status"
                    style={{
                      color: active ? '#15803d' : '#b91c1c',
                      backgroundColor: active
                        ? palette.isDark ? '#064e3b' : '#dcfce7'
                        : palette.isDark ? '#7f1d1d' : '#fee2e2',
                    }}
                  >
                    {active ? t('adminAccounts.active') : t('adminAccounts.inactive')}
                  </span>
                  <button
                    type="button"
                    className="btn-secondary account-toggle"
                    disabled={isSelf || busy}
                    onClick={() => updateAccount(account, { is_active: !active })}
                    style={{ color: palette.fg, borderColor: palette.border }}
                  >
                    {busy
                      ? t('common.saving')
                      : active
                        ? t('adminAccounts.deactivate')
                        : t('adminAccounts.activate')}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <p className="account-help" style={{ color: palette.muted }}>
        {t('adminAccounts.help')}
      </p>
    </section>
  );
}
