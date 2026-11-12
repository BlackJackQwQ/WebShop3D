import { Link } from 'react-router-dom';
import { useTheme } from '../../theme/ThemeContext';

export default function SectionHeader({ eyebrow, title, subtitle, action }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const accent = isDark ? '#38bdf8' : '#0ea5e9';

  return (
    <div className="section-header">
      <div className="section-header__text">
        {eyebrow && (
          <span className="section-header__eyebrow" style={{ color: accent }}>{eyebrow}</span>
        )}
        <h2 style={{ color: fg }}>{title}</h2>
        {subtitle && <p style={{ color: muted }}>{subtitle}</p>}
      </div>

      {action && (
        action.to ? (
          <Link className="section-header__action" to={action.to} style={{ color: accent }}>
            {action.label} →
          </Link>
        ) : (
          <button
            type="button"
            className="section-header__action btn-link"
            onClick={action.onClick}
            style={{ color: accent }}
          >
            {action.label}
          </button>
        )
      )}
    </div>
  );
}
