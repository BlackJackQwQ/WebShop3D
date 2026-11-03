import { useTheme } from '../../theme/ThemeContext';

export default function PageShell({
  eyebrow,
  title,
  subtitle,
  actions,
  wide = false,
  className = '',
  children,
}) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const hasHeader = Boolean(eyebrow || title || subtitle || actions);

  return (
    <main className={`page-shell${wide ? ' page-shell--wide' : ''}${className ? ` ${className}` : ''}`}>
      {hasHeader && (
        <header className="page-head">
          <div className="page-head-text">
            {eyebrow && (
              <span className="page-eyebrow" style={{ color: isDark ? '#38bdf8' : '#0ea5e9' }}>
                {eyebrow}
              </span>
            )}
            {title && <h1 className="page-title" style={{ color: fg }}>{title}</h1>}
            {subtitle && <p className="page-sub" style={{ color: muted }}>{subtitle}</p>}
          </div>
          {actions && <div className="page-actions">{actions}</div>}
        </header>
      )}
      {children}
    </main>
  );
}
