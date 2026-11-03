import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';

const LINKS = [
  { to: '/catalog', label: 'Catalog' },
  { to: '/history', label: 'History' },
  { to: '/profile', label: 'Profile' },
  { to: '/login', label: 'Log in' },
];

export default function SiteFooter() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';
  const link = isDark ? '#7dd3fc' : '#0369a1';

  return (
    <footer
      className="site-footer"
      style={{ borderTopColor: border, color: fg, backgroundColor: isDark ? '#0f172a' : '#f8fafc' }}
    >
      <div className="site-footer-inner">
        <div>
          <strong style={{ fontSize: '1rem' }}>WebShop3D</strong>
          <p style={{ margin: '0.35rem 0 0', color: muted, fontSize: '0.85rem', lineHeight: 1.5 }}>
            Browse the catalogue, track your history and manage your account.
          </p>
        </div>

        <nav className="site-footer-links" aria-label="Footer">
          {LINKS.map(item => (
            <Link key={item.to} to={item.to} style={{ color: link }}>
              {item.label}
            </Link>
          ))}
        </nav>

        <span style={{ fontSize: '0.8rem', color: muted }}>
          © {new Date().getFullYear()} WebShop3D
        </span>
      </div>
    </footer>
  );
}
