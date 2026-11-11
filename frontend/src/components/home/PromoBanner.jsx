import { Link } from 'react-router-dom';
import { useTheme } from '../../theme/ThemeContext';

export default function PromoBanner() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const accent = isDark ? '#38bdf8' : '#0ea5e9';

  return (
    <section className="home-section" aria-label="Featured collection">
      <div
        className="promo-banner"
        style={{
          borderColor: isDark ? '#334155' : '#e2e8f0',
          background: isDark
            ? 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)'
            : 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)',
        }}
      >
        <div className="promo-banner__text">
          <span className="promo-banner__eyebrow" style={{ color: accent }}>Workspace collection</span>
          <h2 style={{ color: fg }}>Build a desk setup that works as hard as you do</h2>
          <p style={{ color: muted }}>
            Keyboards, monitors and accessories selected to fit together. Mix, match and upgrade one piece at a time.
          </p>
          <div className="promo-banner__actions">
            <Link to="/catalog?category=Keyboards" className="btn-primary" style={{ backgroundColor: accent, color: '#ffffff' }}>
              Browse keyboards
            </Link>
            <Link to="/catalog" className="btn-secondary" style={{ borderColor: isDark ? '#475569' : '#cbd5e1', color: fg }}>
              Shop all gear
            </Link>
          </div>
        </div>

        <div className="promo-banner__aside" aria-hidden="true">
          <div className="promo-banner__stat">
            <strong style={{ color: fg }}>6</strong>
            <span style={{ color: muted }}>categories</span>
          </div>
          <div className="promo-banner__stat">
            <strong style={{ color: fg }}>30 days</strong>
            <span style={{ color: muted }}>to return</span>
          </div>
          <div className="promo-banner__stat">
            <strong style={{ color: fg }}>Free</strong>
            <span style={{ color: muted }}>shipping over $50</span>
          </div>
        </div>
      </div>
    </section>
  );
}
