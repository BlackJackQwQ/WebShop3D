import { useTheme } from '../../theme/ThemeContext';

const DEFAULT_POINTS = [
  'Browse a 3D-ready product catalog',
  'Track orders, history and wishlists',
  'Keep your account and security in one place',
];

export default function AuthShell({
  title,
  subtitle,
  eyebrow = 'WebShop3D',
  asideTitle = 'Everything you need to shop in 3D.',
  asidePoints = DEFAULT_POINTS,
  children,
  footer,
}) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';

  return (
    <main className="auth-page">
      <div className="auth-shell">
        <aside
          className="auth-aside"
          style={{
            backgroundColor: isDark ? '#1e293b' : '#ffffff',
            border: `1px solid ${border}`,
            color: fg,
          }}
        >
          <div className="auth-brand">
            <img src="/Logo.png" alt="" style={{ height: '2rem', width: 'auto' }} />
            <span>WebShop3D</span>
          </div>

          <div className="auth-aside-body">
            <h2 style={{ margin: '0 0 1rem', fontSize: '1.5rem', lineHeight: 1.25, letterSpacing: '-0.02em' }}>
              {asideTitle}
            </h2>
            <ul className="auth-points">
              {asidePoints.map(point => (
                <li key={point} style={{ color: muted }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: '0.45rem',
                      height: '0.45rem',
                      borderRadius: '9999px',
                      backgroundColor: isDark ? '#38bdf8' : '#0ea5e9',
                      flexShrink: 0,
                      marginTop: '0.4rem',
                    }}
                  />
                  {point}
                </li>
              ))}
            </ul>
          </div>

          <p style={{ margin: 0, fontSize: '0.78rem', color: muted }}>
            Secure accounts, saved history and a shared storefront.
          </p>
        </aside>

        <section
          className="auth-card"
          style={{
            backgroundColor: isDark ? '#1e293b' : '#ffffff',
            border: `1px solid ${border}`,
            color: fg,
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <header className="auth-head">
            <span className="auth-eyebrow" style={{ color: isDark ? '#38bdf8' : '#0ea5e9' }}>
              {eyebrow}
            </span>
            <h1 style={{ margin: 0, fontSize: '1.6rem', letterSpacing: '-0.02em' }}>{title}</h1>
            {subtitle && (
              <p style={{ margin: '0.35rem 0 0', color: muted, fontSize: '0.9rem' }}>{subtitle}</p>
            )}
          </header>

          {children}

          {footer && <div className="auth-foot">{footer}</div>}
        </section>
      </div>
    </main>
  );
}
