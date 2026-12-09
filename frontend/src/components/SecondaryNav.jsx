import { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useCategories } from '../categories/CategoryContext';
import { useAuth } from '../auth/AuthContext';

export default function SecondaryNav() {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { categories } = useCategories();
  const { user } = useAuth();
  const { pathname, search } = useLocation();
  const [catOpen, setCatOpen] = useState(false);
  const [hoveredItem, setHoveredItem] = useState(null);
  const menuRef = useRef(null);

  const isDark = theme === 'dark';
  const border = isDark ? '#334155' : '#e2e8f0';
  const bg = isDark ? '#0f172a' : '#f8fafc';
  const panelBg = isDark ? '#1e293b' : '#ffffff';
  const hoverBg = isDark ? '#334155' : '#e2e8f0';
  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const accent = isDark ? '#38bdf8' : '#0ea5e9';

  const currentSort = new URLSearchParams(search).get('sort');

  const sections = [
    { id: 'catalog', label: t('secondaryNav.catalog'), to: '/catalog', sort: null },
    { id: 'newest', label: t('secondaryNav.newArrivals'), to: '/catalog?sort=newest', sort: 'newest' },
    { id: 'best', label: t('secondaryNav.bestSellers'), to: '/catalog?sort=best', sort: 'best' },
  ];

  useEffect(() => {
    setCatOpen(false);
  }, [pathname, search]);

  useEffect(() => {
    if (!catOpen) return undefined;
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setCatOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [catOpen]);

  return (
    <nav
      className="secondary-nav"
      aria-label={t('secondaryNav.aria')}
      style={{
        width: '100%',
        backgroundColor: bg,
        borderBottom: `1px solid ${border}`,
        fontFamily: 'inherit',
      }}
    >
      <div
        style={{
          maxWidth: '1280px',
          margin: '0 auto',
          padding: '0.4rem 1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap',
        }}
      >
        {/* Left: Categories dropdown */}
        <div ref={menuRef} style={{ position: 'relative' }}>
          <button
            type="button"
            aria-expanded={catOpen}
            onClick={() => setCatOpen((open) => !open)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.4rem 0.75rem',
              backgroundColor: catOpen ? hoverBg : panelBg,
              color: fg,
              border: `1px solid ${border}`,
              borderRadius: '0.375rem',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
              transition: 'background-color 0.15s',
            }}
          >
            <span aria-hidden="true">☰</span>
            <span>{language === 'vi' ? 'Danh mục' : 'Categories'}</span>
            <span aria-hidden="true" style={{ fontSize: '0.65rem', color: muted }}>
              {catOpen ? '▲' : '▼'}
            </span>
          </button>

          {catOpen && (
            <div
              style={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                left: 0,
                minWidth: '220px',
                backgroundColor: panelBg,
                border: `1px solid ${border}`,
                borderRadius: '0.5rem',
                boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
                padding: '0.35rem',
                zIndex: 50,
                display: 'flex',
                flexDirection: 'column',
                gap: '0.15rem',
              }}
            >
              <Link
                to="/catalog"
                onMouseEnter={() => setHoveredItem('all')}
                onMouseLeave={() => setHoveredItem(null)}
                style={{
                  padding: '0.5rem 0.75rem',
                  color: fg,
                  backgroundColor: hoveredItem === 'all' ? hoverBg : 'transparent',
                  textDecoration: 'none',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  borderRadius: '0.25rem',
                  borderBottom: `1px solid ${border}`,
                  marginBottom: '0.15rem',
                }}
              >
                {t('secondaryNav.catalog')}
              </Link>
              {(categories || []).map((cat) => {
                const slug = cat?.slug || cat?.id || '';
                const label = (language === 'vi' ? cat?.name_vi : cat?.name_en) || cat?.name || slug;
                if (!slug) return null;
                return (
                  <Link
                    key={slug}
                    to={`/catalog?category=${encodeURIComponent(slug)}`}
                    onMouseEnter={() => setHoveredItem(slug)}
                    onMouseLeave={() => setHoveredItem(null)}
                    style={{
                      padding: '0.45rem 0.75rem',
                      color: fg,
                      backgroundColor: hoveredItem === slug ? hoverBg : 'transparent',
                      textDecoration: 'none',
                      fontSize: '0.85rem',
                      borderRadius: '0.25rem',
                    }}
                  >
                    {label}
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Center: Primary store sections */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem',
            flexWrap: 'wrap',
          }}
        >
          {sections.map(({ id, label, to, sort }) => {
            const isActive = pathname === '/catalog' && (sort ? currentSort === sort : !currentSort);
            const isHovered = hoveredItem === id;
            return (
              <Link
                key={id}
                to={to}
                aria-current={isActive ? 'page' : undefined}
                onMouseEnter={() => setHoveredItem(id)}
                onMouseLeave={() => setHoveredItem(null)}
                style={{
                  padding: '0.4rem 0.85rem',
                  borderRadius: '0.375rem',
                  color: isActive ? '#ffffff' : fg,
                  backgroundColor: isActive ? accent : isHovered ? hoverBg : 'transparent',
                  textDecoration: 'none',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                  transition: 'background-color 0.15s, color 0.15s',
                }}
              >
                {label}
              </Link>
            );
          })}
        </div>

        {/* Right: Quick utility / shipping info */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            fontSize: '0.8rem',
            color: muted,
          }}
        >
          <span>{language === 'vi' ? 'Miễn phí vận chuyển từ $50' : 'Free shipping $50+'}</span>
          {user && (
            <Link
              to="/history"
              onMouseEnter={() => setHoveredItem('orders')}
              onMouseLeave={() => setHoveredItem(null)}
              style={{
                padding: '0.3rem 0.65rem',
                borderRadius: '0.375rem',
                border: `1px solid ${border}`,
                backgroundColor: hoveredItem === 'orders' ? hoverBg : panelBg,
                color: fg,
                textDecoration: 'none',
                fontWeight: 600,
              }}
            >
              {language === 'vi' ? 'Đơn hàng' : 'Orders'}
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
