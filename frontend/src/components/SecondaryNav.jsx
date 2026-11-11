import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';

export default function SecondaryNav() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';
  const sections = [
    { label: t('secondaryNav.catalog'), to: '/catalog' },
    { label: t('secondaryNav.newArrivals'), to: '/catalog?sort=newest' },
    { label: t('secondaryNav.bestSellers'), to: '/catalog?sort=best' },
  ];

  return (
    <nav
      className="secondary-nav"
      aria-label={t('secondaryNav.aria')}
      style={{
        display: 'flex',
        width: '100%',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      {sections.map(({ label, to }) => (
        <Link
          key={label}
          to={to}
          style={{
            flex: 1,
            textAlign: 'center',
            padding: '0.75rem 1rem',
            backgroundColor: isDark ? '#0f172a' : '#f1f5f9',
            color: isDark ? '#e2e8f0' : '#0f172a',
            textDecoration: 'none',
            borderRight: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
            borderBottom: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`,
            fontWeight: 600,
            transition: 'background-color 0.2s',
          }}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
