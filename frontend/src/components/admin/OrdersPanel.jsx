import { useMemo, useState } from 'react';
import { orderApi } from '../../api/client';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatPrice } from '../../data/catalog';

const ORDER_STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
const PAYMENT_STATUSES = ['unpaid', 'paid', 'refunded'];

export default function OrdersPanel({
  orders,
  loading,
  palette,
  onReload,
  notify,
}) {
  const { language } = useLanguage();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'all' && order.status !== statusFilter) return false;
      if (!q) return true;
      return (
        order.code.toLowerCase().includes(q)
        || (order.shipping_address?.full_name || '').toLowerCase().includes(q)
        || (order.shipping_address?.email || '').toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter]);

  const updateOrder = async (order, patch) => {
    setBusyId(order.id);
    try {
      await orderApi.adminUpdate(order.id, patch);
      notify('success', `${order.code} updated.`);
      await onReload({ silent: true });
    } catch (err) {
      notify('error', err.message || 'Failed to update order.');
    } finally {
      setBusyId(null);
    }
  };

  const controlStyle = {
    backgroundColor: palette.insetBg,
    color: palette.fg,
    border: `1px solid ${palette.border}`,
    borderRadius: '0.5rem',
    padding: '0.45rem 0.65rem',
    fontSize: '0.875rem',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div
        className="panel"
        style={{
          backgroundColor: palette.panelBg,
          borderColor: palette.border,
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.75rem',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '1rem',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={language === 'vi' ? 'Tìm ORD-00001, tên, email...' : 'Search ORD-00001, name, email...'}
            style={{ ...controlStyle, minWidth: '220px' }}
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={controlStyle}
          >
            <option value="all">{language === 'vi' ? 'Tất cả trạng thái' : 'All statuses'}</option>
            {ORDER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </option>
            ))}
          </select>
        </div>

        <span style={{ color: palette.muted, fontSize: '0.85rem' }}>
          {filtered.length} / {orders.length}
        </span>
      </div>

      {loading ? (
        <div className="panel" style={{ backgroundColor: palette.panelBg, borderColor: palette.border, padding: '1.5rem', color: palette.muted }}>
          Loading orders...
        </div>
      ) : filtered.length === 0 ? (
        <div className="panel" style={{ backgroundColor: palette.panelBg, borderColor: palette.border, padding: '1.5rem', color: palette.muted }}>
          No orders match the current filter.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {filtered.map((order) => {
            const isBusy = busyId === order.id;
            const isExpanded = expandedId === order.id;
            return (
              <div
                key={order.id}
                className="panel"
                style={{
                  backgroundColor: palette.panelBg,
                  borderColor: palette.border,
                  padding: '1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <strong style={{ color: palette.fg }}>{order.code}</strong>
                    <span style={{ color: palette.muted, marginLeft: '0.6rem', fontSize: '0.85rem' }}>
                      {order.shipping_address?.full_name} · {order.shipping_address?.email}
                    </span>
                    <div style={{ color: palette.muted, fontSize: '0.8rem', marginTop: '0.2rem' }}>
                      {order.item_count} item(s) · {formatPrice(order.total, language)} · {order.payment_method.toUpperCase()}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                    <select
                      aria-label={`Order status for ${order.code}`}
                      value={order.status}
                      disabled={isBusy}
                      onChange={(e) => updateOrder(order, { status: e.target.value })}
                      style={controlStyle}
                    >
                      {ORDER_STATUSES.map((status) => (
                        <option key={status} value={status}>{status}</option>
                      ))}
                    </select>

                    <select
                      aria-label={`Payment status for ${order.code}`}
                      value={order.payment_status}
                      disabled={isBusy}
                      onChange={(e) => updateOrder(order, { payment_status: e.target.value })}
                      style={controlStyle}
                    >
                      {PAYMENT_STATUSES.map((status) => (
                        <option key={status} value={status}>{status}</option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : order.id)}
                      style={{ ...controlStyle, cursor: 'pointer' }}
                    >
                      {isExpanded ? 'Hide' : 'Details'}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div
                    style={{
                      borderTop: `1px solid ${palette.border}`,
                      paddingTop: '0.75rem',
                      display: 'grid',
                      gap: '0.5rem',
                      fontSize: '0.85rem',
                      color: palette.muted,
                    }}
                  >
                    <div>
                      <strong style={{ color: palette.fg }}>Shipping:</strong>{' '}
                      {order.shipping_address?.address_line1}, {order.shipping_address?.city}, {order.shipping_address?.country} ({order.shipping_address?.phone})
                    </div>
                    {order.notes && (
                      <div>
                        <strong style={{ color: palette.fg }}>Notes:</strong> {order.notes}
                      </div>
                    )}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                      <strong style={{ color: palette.fg }}>Items:</strong>
                      {order.items.map((item) => (
                        <div key={item.id}>
                          {item.quantity}x {item.name} — {formatPrice(item.line_total, language)}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
