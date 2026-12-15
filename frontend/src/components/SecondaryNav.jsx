import { Link, useLocation } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useCategories } from '../categories/CategoryContext';

export default function SecondaryNav() {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { categories } = useCategories();
  const { pathname, search } = useLocation();

  const isDark = theme === 'dark';
  const border = 'var(--border)';
  const bg = 'var(--surface-2)';
  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const accent = 'var(--accent)';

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
          gridTemplateColumns: '1fr auto',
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

        {/* Right: Discovery / sort links */}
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
          <Link
            to="/vip"
            style={{
              color: pathname === '/vip' ? accent : fg,
              textDecoration: 'none',
              fontWeight: 700,
              fontSize: '0.875rem',
            }}
          >
            ◆ {t('membership.title')}
          </Link>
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
      </div>
    </nav>
  );
}
