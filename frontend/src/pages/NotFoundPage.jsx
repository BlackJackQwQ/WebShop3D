import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import PageShell from '../components/layout/PageShell';

const QUICK_LINKS = [
  { to: '/catalog', label: 'Catalog' },
  { to: '/history', label: 'History' },
  { to: '/profile', label: 'Profile' },
];

export default function NotFoundPage() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';

  return (
    <PageShell className="notfound-shell">
      <section
        className="notfound-card"
        style={{
          backgroundColor: isDark ? '#1e293b' : '#ffffff',
          border: `1px solid ${border}`,
          color: fg,
        }}
      >
        <div style={{ fontSize: '3.5rem', fontWeight: 800, lineHeight: 1, color: isDark ? '#38bdf8' : '#0ea5e9' }}>
          404
        </div>
        <h1 style={{ margin: '0.75rem 0 0.35rem', fontSize: '1.5rem', letterSpacing: '-0.02em' }}>
          Page not found
        </h1>
        <p style={{ margin: '0 0 1.5rem', color: muted, fontSize: '0.9rem' }}>
          The page you are looking for does not exist or has moved.
        </p>

        <div className="notfound-actions">
          <Link
            to="/"
            className="btn-primary"
            style={{ background: isDark ? '#38bdf8' : '#0ea5e9', color: '#ffffff', textDecoration: 'none' }}
          >
            Back to home
          </Link>
          <Link
            to="/catalog"
            className="btn-secondary"
            style={{ color: fg, borderColor: border, textDecoration: 'none' }}
          >
            Browse catalog
          </Link>
        </div>

        <nav className="notfound-links" aria-label="Quick links">
          {QUICK_LINKS.map(link => (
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
