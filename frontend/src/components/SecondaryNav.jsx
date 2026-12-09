import { Link, useLocation } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useCategories } from '../categories/CategoryContext';
import { useAuth } from '../auth/AuthContext';
import { useCart } from '../cart/CartContext';

export default function SecondaryNav() {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { categories } = useCategories();
  const { user } = useAuth();
  const { itemCount } = useCart();
  const { pathname, search } = useLocation();

  const isDark = theme === 'dark';
  const border = isDark ? '#334155' : '#e2e8f0';
  const bg = isDark ? '#0f172a' : '#f1f5f9';
  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const accent = isDark ? '#38bdf8' : '#0ea5e9';

  const params = new URLSearchParams(search);
  const currentSort = params.get('sort');
  const currentCategory = params.get('category');

  const sortLinks = [
    { id: 'newest', label: t('secondaryNav.newArrivals'), to: '/catalog?sort=newest', sort: 'newest' },
    { id: 'best', label: t('secondaryNav.bestSellers'), to: '/catalog?sort=best', sort: 'best' },
  ];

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
          padding: '0.5rem 1rem',
          display: 'grid',
          gridTemplateColumns: '1fr auto auto',
          alignItems: 'center',
          gap: '1rem',
        }}
      >
        {/* Left: Direct category links */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            overflowX: 'auto',
            whiteSpace: 'nowrap',
          }}
        >
          <Link
            to="/catalog"
            style={{
              color: pathname === '/catalog' && !currentCategory && !currentSort ? accent : fg,
              textDecoration: 'none',
              fontWeight: 600,
              fontSize: '0.875rem',
            }}
          >
            {t('secondaryNav.catalog')}
          </Link>

          {(categories || []).map((cat) => {
            const slug = cat?.slug || cat?.id || '';
            const label = (language === 'vi' ? cat?.name_vi : cat?.name_en) || cat?.name || slug;
            if (!slug) return null;
            const isActive = pathname === '/catalog' && currentCategory === slug;
            return (
              <Link
                key={slug}
                to={`/catalog?category=${encodeURIComponent(slug)}`}
                style={{
                  color: isActive ? accent : muted,
                  textDecoration: 'none',
                  fontWeight: isActive ? 600 : 500,
                  fontSize: '0.875rem',
                }}
              >
                {label}
              </Link>
            );
          })}
        </div>

        {/* Center: Discovery / sort links */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            borderLeft: `1px solid ${border}`,
            paddingLeft: '1rem',
            whiteSpace: 'nowrap',
          }}
        >
          {sortLinks.map(({ id, label, to, sort }) => {
            const isActive = pathname === '/catalog' && currentSort === sort;
            return (
              <Link
                key={id}
                to={to}
                style={{
                  color: isActive ? accent : fg,
                  textDecoration: 'none',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                }}
              >
                {label}
              </Link>
            );
          })}
        </div>

        {/* Right: Store utility links (Orders + Cart count) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            borderLeft: `1px solid ${border}`,
            paddingLeft: '1rem',
            whiteSpace: 'nowrap',
            fontSize: '0.875rem',
          }}
        >
          {user && (
            <Link
              to="/history"
              style={{
                color: pathname === '/history' ? accent : fg,
                textDecoration: 'none',
                fontWeight: 600,
              }}
            >
              {language === 'vi' ? 'Đơn hàng' : 'Orders'}
            </Link>
          )}
          <Link
            to="/cart"
            style={{
              color: pathname === '/cart' ? accent : fg,
              textDecoration: 'none',
              fontWeight: 600,
            }}
          >
            {language === 'vi' ? `Giỏ hàng (${itemCount})` : `Cart (${itemCount})`}
          </Link>
        </div>
      </div>
    </nav>
  );
}
