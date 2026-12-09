import { Link } from 'react-router-dom';
import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { GlobeIcon, MoonIcon, SunIcon } from '../icons/FlatIcons';

export default function AuthShell({
  title,
  subtitle,
  eyebrow,
  asideTitle,
  asidePoints,
  asideFooter,
  children,
  footer,
  showChrome = true,
}) {
  const { theme, toggle } = useTheme();
  const { t, language, toggleLanguage, currentLanguage } = useLanguage();
  const isDark = theme === 'dark';

  const points = asidePoints || [
    t('auth.asidePoint1'),
    t('auth.asidePoint2'),
    t('auth.asidePoint3'),
  ];

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';

  return (
    <main className="auth-page">
      {showChrome && (
        <header className="auth-topbar">
          <Link to="/" className="auth-topbar__brand" aria-label={t('nav.home')}>
            <img src="/Logo.png" alt="" style={{ height: '2rem', width: 'auto' }} />
            <span>WebShop3D</span>
          </Link>

          <div className="auth-controls">
            <button
              type="button"
              className="auth-control"
              onClick={toggleLanguage}
              aria-label={language === 'en' ? t('nav.switchToVietnamese') : t('nav.switchToEnglish')}
              title={language === 'en' ? t('nav.switchToVietnamese') : t('nav.switchToEnglish')}
              style={{ height: '36px', boxSizing: 'border-box', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <GlobeIcon size={15} />
              <span>{currentLanguage.short}</span>
            </button>
            <button
              type="button"
              className="auth-control"
              onClick={toggle}
              aria-label={t('nav.toggleTheme')}
              title={t('nav.toggleTheme')}
              style={{ width: '36px', height: '36px', padding: 0, boxSizing: 'border-box', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
            >
              {theme === 'light' ? <MoonIcon size={16} /> : <SunIcon size={16} />}
            </button>
          </div>
        </header>
      )}

      <div className="auth-shell">
        <aside
          className="auth-aside"
          style={{
            backgroundColor: isDark ? '#1e293b' : '#ffffff',
            border: `1px solid ${border}`,
            color: fg,
          }}
        >
          <div className="auth-aside-body">
            <h2 style={{ margin: '0 0 1rem', fontSize: '1.5rem', lineHeight: 1.25, letterSpacing: '-0.02em' }}>
              {asideTitle || t('auth.asideTitle')}
            </h2>
            <ul className="auth-points">
              {points.map(point => (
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
            {asideFooter || t('auth.asideFooter')}
          </p>
        </aside>

        <section
          className="auth-card"
          style={{
            backgroundColor: isDark ? '#1e293b' : '#ffffff',
            border: `1px solid ${border}`,
            color: fg,
            fontFamily: 'inherit',
          }}
        >
          <header className="auth-head">
            <span className="auth-eyebrow" style={{ color: isDark ? '#38bdf8' : '#0ea5e9' }}>
              {eyebrow || t('auth.account')}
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
