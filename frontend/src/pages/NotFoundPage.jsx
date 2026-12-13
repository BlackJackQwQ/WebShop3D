import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import PageShell from '../components/layout/PageShell';

export default function NotFoundPage() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';

  const quickLinks = [
    { to: '/catalog', label: t('common.catalog') },
    { to: '/history', label: t('common.history') },
    { to: '/profile', label: t('common.profile') },
  ];

  return (
    <PageShell className="notfound-shell">
      <section
        className="notfound-card"
        style={{
          backgroundColor: 'var(--surface)',
          border: `1px solid ${border}`,
          color: fg,
        }}
      >
        <div style={{ fontSize: '3.5rem', fontWeight: 800, lineHeight: 1, color: 'var(--accent)' }}>
          404
        </div>
        <h1 style={{ margin: '0.75rem 0 0.35rem', fontSize: '1.5rem', letterSpacing: '-0.02em' }}>
          {t('notFound.title')}
        </h1>
        <p style={{ margin: '0 0 1.5rem', color: muted, fontSize: '0.9rem' }}>
          {t('notFound.text')}
        </p>

        <div className="notfound-actions">
          <Link
            to="/"
            className="btn-primary"
            style={{ background: 'var(--accent)', color: 'var(--on-accent)', textDecoration: 'none' }}
          >
            {t('notFound.backHome')}
          </Link>
          <Link
            to="/catalog"
            className="btn-secondary"
            style={{ color: fg, borderColor: border, textDecoration: 'none' }}
          >
            {t('notFound.browseCatalog')}
          </Link>
        </div>

        <nav className="notfound-links" aria-label={t('notFound.quickLinks')}>
          {quickLinks.map(link => (
            <Link
              key={link.to}
              to={link.to}
              style={{
                display: 'block',
                padding: '0.6rem 0.5rem',
                borderRadius: '0.5rem',
                border: `1px solid ${border}`,
                color: muted,
                textDecoration: 'none',
                fontSize: '0.82rem',
                fontWeight: 500,
              }}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </section>
    </PageShell>
  );
}
