import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLanguage } from '../../i18n/LanguageContext';
import { notificationApi } from '../../api/client';
import { useLiveEvents } from '../../hooks/liveEvents';
import { BellIcon } from '../icons/FlatIcons';

export default function NotificationBell() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const wrapperRef = useRef(null);

  const loadCount = useCallback(async () => {
    try {
      const data = await notificationApi.unreadCount();
      setUnread(Number(data?.unread || 0));
    } catch { /* keep last count */ }
  }, []);

  const loadList = useCallback(async () => {
    try {
      const data = await notificationApi.list(8);
      setItems(Array.isArray(data?.items) ? data.items : []);
      setUnread(Number(data?.unread || 0));
    } catch { /* keep last list */ }
  }, []);

  useEffect(() => { loadCount(); }, [loadCount]);

  useLiveEvents((event) => {
    if (event.type === 'notification.new') {
      loadCount();
      if (open) loadList();
    }
  });

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  const toggle = () => {
    setOpen((value) => {
      if (!value) loadList();
      return !value;
    });
  };

  const openItem = async (item) => {
    if (!item.is_read) {
      setItems((current) => current.map((row) => (row.id === item.id ? { ...row, is_read: true } : row)));
      setUnread((value) => Math.max(0, value - 1));
      notificationApi.markRead(item.id).catch(() => {});
    }
    setOpen(false);
    if (item.link) navigate(item.link);
  };

  const localVars = (item) => {
    const vars = { ...(item.vars || {}) };
    for (const key of ['toTier', 'fromTier']) {
      if (vars[key]) vars[key] = t(`membership.tiers.${vars[key]}`);
    }
    return vars;
  };

  const markAll = async () => {
    try {
      await notificationApi.markAllRead();
      setItems((current) => current.map((row) => ({ ...row, is_read: true })));
      setUnread(0);
    } catch { /* keep state */ }
  };

  return (
    <div ref={wrapperRef} style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={toggle}
        aria-label={t('notifications.title')}
        title={t('notifications.title')}
        aria-expanded={open}
        style={{
          position: 'relative',
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          width: '44px', height: '44px', padding: 0, boxSizing: 'border-box',
          borderRadius: 'var(--radius-sm)', border: '1px solid var(--border)',
          backgroundColor: 'var(--surface)', color: 'var(--text)', cursor: 'pointer',
        }}
      >
        <BellIcon size={17} />
        {unread > 0 && (
          <span
            aria-hidden="true"
            style={{
              position: 'absolute', top: '-0.25rem', right: '-0.25rem',
              backgroundColor: 'var(--danger)', color: 'var(--on-accent)',
              borderRadius: '9999px', fontSize: '0.65rem', padding: '0.1rem 0.35rem',
              fontWeight: 700, minWidth: '1.1rem', textAlign: 'center',
            }}
          >
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          className="panel"
          style={{
            position: 'absolute', right: 0, top: 'calc(100% + 8px)', zIndex: 60,
            width: 'min(340px, 90vw)', maxHeight: '70vh', overflowY: 'auto',
            backgroundColor: 'var(--surface)', borderColor: 'var(--border)',
            padding: '0.6rem', boxShadow: 'var(--shadow-md, 0 8px 24px rgba(0,0,0,0.18))',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.2rem 0.35rem 0.5rem' }}>
            <strong style={{ color: 'var(--text)', fontSize: '0.9rem' }}>{t('notifications.title')}</strong>
            {unread > 0 && (
              <button type="button" className="btn-link" onClick={markAll} style={{ color: 'var(--accent)', fontSize: '0.8rem' }}>
                {t('notifications.markAllRead')}
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', padding: '0.4rem 0.35rem 0.7rem', margin: 0, fontSize: '0.88rem' }}>
              {t('notifications.empty')}
            </p>
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => openItem(item)}
                    style={{
                      display: 'flex', gap: '0.5rem', width: '100%', textAlign: 'left',
                      padding: '0.55rem 0.5rem', borderRadius: '0.4rem', cursor: 'pointer',
                      border: 'none', backgroundColor: item.is_read ? 'transparent' : 'var(--accent-soft)',
                      color: 'var(--text)', fontFamily: 'inherit',
                    }}
                  >
                    {!item.is_read && (
                      <span aria-hidden="true" style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: 'var(--accent)', marginTop: '0.35rem', flexShrink: 0 }} />
                    )}
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: 'block', fontSize: '0.88rem', fontWeight: item.is_read ? 400 : 600 }}>
                        {t(item.title_key, localVars(item))}
                      </span>
                      <span style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {String(item.created_at || '').slice(0, 16).replace('T', ' ')}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div style={{ padding: '0.5rem 0.35rem 0.2rem', borderTop: '1px solid var(--border-subtle)' }}>
            <Link to="/notifications" onClick={() => setOpen(false)} style={{ color: 'var(--accent)', fontSize: '0.85rem' }}>
              {t('notifications.viewAll')}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
