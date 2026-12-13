import { Link } from 'react-router-dom';
import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';

export default function PromoBanner() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const accent = 'var(--accent)';

  return (
    <section className="home-section" aria-label={t('promo.aria')}>
      <div
        className="promo-banner"
        style={{
          borderColor: 'var(--border)',
          background: 'linear-gradient(135deg, var(--surface) 0%, var(--bg-subtle) 100%)',
        }}
      >
        <div className="promo-banner__text">
          <span className="promo-banner__eyebrow" style={{ color: accent }}>{t('promo.eyebrow')}</span>
          <h2 style={{ color: fg }}>{t('promo.title')}</h2>
          <p style={{ color: muted }}>{t('promo.text')}</p>
          <div className="promo-banner__actions">
            <Link to="/catalog?category=filament" className="btn-primary" style={{ backgroundColor: accent, color: 'var(--on-accent)' }}>
              {t('promo.browseKeyboards')}
            </Link>
            <Link to="/catalog" className="btn-secondary" style={{ borderColor: 'var(--border-strong)', color: fg }}>
              {t('promo.shopAll')}
            </Link>
          </div>
        </div>

        <div className="promo-banner__aside" aria-hidden="true">
          <div className="promo-banner__stat">
            <strong style={{ color: fg }}>6</strong>
            <span style={{ color: muted }}>{t('promo.categories')}</span>
          </div>
          <div className="promo-banner__stat">
            <strong style={{ color: fg }}>{t('promo.returnDays')}</strong>
            <span style={{ color: muted }}>{t('promo.returnLabel')}</span>
          </div>
          <div className="promo-banner__stat">
            <strong style={{ color: fg }}>{t('promo.free')}</strong>
            <span style={{ color: muted }}>{t('promo.shippingOver')}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
