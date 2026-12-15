import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../i18n/LanguageContext';
import { useLiveEvents } from '../../hooks/liveEvents';

const ToastContext = createContext(null);

const TYPE_COLORS = {
  success: 'var(--success)',
  error: 'var(--danger)',
  warning: 'var(--warning)',
  info: 'var(--accent)',
};

// Notification types that should pop up as toasts (minor ones stay bell-only).
const POPUP_TYPES = new Set([
  'order.placed',
  'order.status',
  'wallet.topup_completed',
  'membership.upgraded',
  'membership.downgraded',
  'vip.subscribed',
  'wishlist.price_drop',
  'wishlist.back_in_stock',
  'wishlist.out_of_stock',
  'deal.expiring',
  'voucher.expiring',
]);

let nextId = 1;

export function ToastProvider({ children }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const showToast = useCallback(({ type = 'info', title, message = '', link = null, timeout = 6000 }) => {
    const id = nextId;
    nextId += 1;
    setToasts((current) => [...current.slice(-3), { id, type, title, message, link }]);
    if (timeout > 0) {
      const timer = setTimeout(() => dismiss(id), timeout);
      timers.current.set(id, timer);
    }
    return id;
  }, [dismiss]);

  useLiveEvents((event) => {
    if (event.type !== 'notification.new') return;
    const notification = event.notification;
    if (!notification || !POPUP_TYPES.has(notification.type)) return;
    const vars = { ...(notification.vars || {}) };
    for (const key of ['toTier', 'fromTier']) {
      if (vars[key]) vars[key] = t(`membership.tiers.${vars[key]}`);
    }
    const type = notification.type.startsWith('order')
      ? 'info'
      : notification.type.includes('downgraded') || notification.type.includes('expiring') || notification.type.includes('out_of_stock')
        ? 'warning'
        : 'success';
    showToast({
      type,
      title: t(notification.title_key, vars),
      link: notification.link,
    });
  });

  const openToast = (toast) => {
    dismiss(toast.id);
    if (toast.link) navigate(toast.link);
  };

  return (
    <ToastContext.Provider value={{ showToast, dismiss }}>
      {children}
      <div
        aria-live="polite"
        style={{
          position: 'fixed',
          right: '1rem',
          bottom: '1rem',
          zIndex: 120,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.55rem',
          width: 'min(360px, calc(100vw - 2rem))',
        }}
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="panel toast-popup"
            role="status"
            onClick={() => openToast(toast)}
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border-strong)',
              borderLeft: `4px solid ${TYPE_COLORS[toast.type] || TYPE_COLORS.info}`,
              padding: '0.7rem 0.85rem',
              cursor: toast.link ? 'pointer' : 'default',
              boxShadow: 'var(--shadow-md, 0 8px 24px rgba(0,0,0,0.18))',
              display: 'flex',
              gap: '0.6rem',
              alignItems: 'flex-start',
            }}
          >
            <div style={{ minWidth: 0, flex: 1 }}>
              <strong style={{ color: 'var(--text)', fontSize: '0.88rem', display: 'block' }}>{toast.title}</strong>
              {toast.message && (
                <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem', display: 'block', marginTop: '0.15rem' }}>
                  {toast.message}
                </span>
              )}
            </div>
            <button
              type="button"
              aria-label={t('common.close')}
              onClick={(e) => { e.stopPropagation(); dismiss(toast.id); }}
              style={{
                background: 'transparent', border: 'none', color: 'var(--text-muted)',
                cursor: 'pointer', fontSize: '1rem', lineHeight: 1, padding: '0.1rem 0.25rem', fontFamily: 'inherit',
              }}
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
