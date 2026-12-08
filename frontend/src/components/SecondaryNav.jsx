import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';

export default function SecondaryNav() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const { pathname, search } = useLocation();
  const [hovered, setHovered] = useState(null);
  const isDark = theme === 'dark';

  const sections = [
    { id: 'catalog', label: t('secondaryNav.catalog'), to: '/catalog', sort: null },
    { id: 'newest', label: t('secondaryNav.newArrivals'), to: '/catalog?sort=newest', sort: 'newest' },
    { id: 'best', label: t('secondaryNav.bestSellers'), to: '/catalog?sort=best', sort: 'best' },
  ];

  const currentSort = new URLSearchParams(search).get('sort');
  const accent = isDark ? '#38bdf8' : '#0ea5e9';
  const border = isDark ? '#334155' : '#e2e8f0';
  const barBg = isDark ? '#0f172a' : '#f1f5f9';
  const hoverBg = isDark ? '#1e293b' : '#e2e8f0';

  return (
    <nav
      className="secondary-nav"
      aria-label={t('secondaryNav.aria')}
      style={{
        display: 'flex',
        width: '100%',
        padding: '0.4rem 0.75rem',
        gap: '0.5rem',
        backgroundColor: barBg,
        borderBottom: `1px solid ${border}`,
        fontFamily: 'inherit',
      }}
    >
      {sections.map(({ id, label, to, sort }) => {
        const isActive = pathname === '/catalog' && (sort ? currentSort === sort : !currentSort);
        const isHovered = hovered === id;

        return (
          <Link
            key={id}
            to={to}
            aria-current={isActive ? 'page' : undefined}
            onMouseEnter={() => setHovered(id)}
            onMouseLeave={() => setHovered(null)}
            style={{
              flex: 1,
              textAlign: 'center',
              padding: '0.55rem 1rem',
              borderRadius: '0.5rem',
              backgroundColor: isActive ? accent : isHovered ? hoverBg : 'transparent',
              color: isActive ? '#ffffff' : isDark ? '#e2e8f0' : '#0f172a',
              border: `1px solid ${isActive ? accent : border}`,
              textDecoration: 'none',
              fontWeight: 600,
              fontSize: '0.9rem',
              transition: 'background-color 0.2s, color 0.2s, border-color 0.2s',
            }}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
