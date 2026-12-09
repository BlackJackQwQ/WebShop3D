import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useCategories } from '../categories/CategoryContext';

export default function SecondaryNav() {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { categories } = useCategories();
  const { pathname, search } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const isDark = theme === 'dark';

  const bg = isDark ? '#0f172a' : '#f1f5f9';
  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const border = isDark ? '#334155' : '#e2e8f0';
  const panelBg = isDark ? '#1e293b' : '#ffffff';
  const accent = isDark ? '#38bdf8' : '#0ea5e9';

  const currentSort = new URLSearchParams(search).get('sort');
  const currentCategory = new URLSearchParams(search).get('category');

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname, search]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onPointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [menuOpen]);

  const itemStyle = (active = false) => ({
    flex: 1,
    textAlign: 'center',
    padding: '0.75rem 1rem',
    backgroundColor: bg,
    color: active ? accent : fg,
    textDecoration: 'none',
    borderRight: `1px solid ${border}`,
    borderBottom: `1px solid ${border}`,
    fontWeight: 600,
    fontFamily: 'inherit',
    fontSize: 'inherit',
    transition: 'background-color 0.2s, color 0.2s',
  });

  return (
    <nav
      className="secondary-nav"
      aria-label={t('secondaryNav.aria')}
      style={{
        display: 'flex',
        width: '100%',
        fontFamily: 'inherit',
        position: 'relative',
      }}
    >
      <div ref={menuRef} style={{ flex: 1, position: 'relative', display: 'flex' }}>
        <button
          type="button"
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          onClick={() => setMenuOpen((open) => !open)}
          style={{
            ...itemStyle(pathname === '/catalog' && (!currentSort || Boolean(currentCategory))),
            borderTop: 'none',
            borderLeft: 'none',
            cursor: 'pointer',
          }}
        >
          {t('secondaryNav.catalog')} {menuOpen ? '▴' : '▾'}
        </button>

        {menuOpen && (
          <div
            role="menu"
            style={{
              position: 'absolute',
              top: '100%',
              left: 0,
              right: 0,
              zIndex: 40,
              backgroundColor: panelBg,
              border: `1px solid ${border}`,
              borderTop: 'none',
              boxShadow: '0 10px 25px rgba(15, 23, 42, 0.15)',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <Link
              to="/catalog"
              role="menuitem"
              style={{
                padding: '0.65rem 1rem',
                color: !currentCategory && pathname === '/catalog' ? accent : fg,
                textDecoration: 'none',
                borderBottom: `1px solid ${border}`,
                fontWeight: 600,
                fontSize: '0.9rem',
              }}
            >
              {t('catalog.allCategories', 'All Categories')}
            </Link>
            {categories.map((cat) => {
              const label = language === 'vi' ? (cat.name_vi || cat.name) : cat.name;
              const isSelected = currentCategory === cat.slug;
              return (
                <Link
                  key={cat.slug}
                  to={`/catalog?category=${encodeURIComponent(cat.slug)}`}
                  role="menuitem"
                  style={{
                    padding: '0.6rem 1rem',
                    color: isSelected ? accent : fg,
                    textDecoration: 'none',
                    borderBottom: `1px solid ${border}`,
                    fontSize: '0.9rem',
                  }}
                >
                  {label}
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <Link
        to="/catalog?sort=newest"
        style={itemStyle(pathname === '/catalog' && currentSort === 'newest')}
      >
        {t('secondaryNav.newArrivals')}
      </Link>

      <Link
        to="/catalog?sort=best"
        style={{
          ...itemStyle(pathname === '/catalog' && currentSort === 'best'),
          borderRight: 'none',
        }}
      >
        {t('secondaryNav.bestSellers')}
      </Link>
    </nav>
  );
}
