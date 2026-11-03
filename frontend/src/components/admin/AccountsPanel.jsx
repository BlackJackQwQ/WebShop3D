import { useMemo, useState } from 'react';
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
  const [query, setQuery] = useState('');
  const [savingId, setSavingId] = useState(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return accounts;

    return accounts.filter(account => {
      const haystack = [
        account.username,
        account.email,
        account.first_name,
        account.last_name,
        account.role,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [accounts, query]);

  const updateAccount = async (account, patch) => {
    setSavingId(account.id);
    try {
      await accountApi.update({ id: account.id, ...patch });
      await onRefresh?.({ silent: true });
      onNotice?.({ type: 'success', text: `Updated ${displayName(account)}.` });
    } catch (err) {
      onNotice?.({ type: 'error', text: err.message || 'Failed to update account.' });
    } finally {
      setSavingId(null);
    }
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
            Accounts &amp; Roles
          </h2>
          <p className="workspace-panel-sub" style={{ color: palette.muted }}>
            {loading ? 'Loading accounts…' : `${accounts.length} accounts registered`}
          </p>
        </div>
        <input
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search accounts"
          aria-label="Search accounts"
          className="account-search"
          style={{ ...inputStyle, width: 'auto', maxWidth: '240px' }}
        />
      </div>

      <div className="account-table">
        <div className="account-table-head" style={{ color: palette.muted, borderColor: palette.border }}>
          <span>Account</span>
          <span>Email</span>
          <span>Role</span>
          <span style={{ textAlign: 'right' }}>Access</span>
        </div>

        {loading ? (
          <div className="admin-skeleton-list" aria-label="Loading accounts">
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
            {accounts.length === 0 ? 'No accounts found.' : 'No accounts match your search.'}
          </div>
        ) : (
          filtered.map(account => {
            const isSelf = account.id === currentUserId;
            const busy = savingId === account.id;
            const active = Boolean(account.is_active);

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
                          you
                        </span>
                      )}
                    </div>
                    <div className="account-username" style={{ color: palette.muted }}>
                      @{account.username}
                    </div>
                  </div>
                </div>

                <span className="account-email" style={{ color: palette.muted }}>
                  {account.email}
                </span>

                <div className="account-role">
                  <select
                    value={account.role}
                    disabled={isSelf || busy}
                    onChange={e => updateAccount(account, { role: e.target.value })}
                    aria-label={`Role for ${displayName(account)}`}
                    style={inputStyle}
                  >
                    {ROLES.map(role => (
                      <option key={role} value={role}>
                        {role}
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
                    {active ? 'Active' : 'Inactive'}
                  </span>
                  <button
                    type="button"
                    className="btn-secondary account-toggle"
                    disabled={isSelf || busy}
                    onClick={() => updateAccount(account, { is_active: !active })}
                    style={{ color: palette.fg, borderColor: palette.border }}
                  >
                    {busy ? 'Saving…' : active ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <p className="account-help" style={{ color: palette.muted }}>
        You cannot change your own role or deactivate your own account. At least one active owner
        must always remain.
      </p>
    </section>
  );
}
