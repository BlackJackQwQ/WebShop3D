import { Link } from 'react-router-dom';
import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';

export default function PromoBanner() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const accent = isDark ? '#38bdf8' : '#0ea5e9';

  return (
    <section className="home-section" aria-label={t('promo.aria')}>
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
          <span className="promo-banner__eyebrow" style={{ color: accent }}>{t('promo.eyebrow')}</span>
          <h2 style={{ color: fg }}>{t('promo.title')}</h2>
          <p style={{ color: muted }}>{t('promo.text')}</p>
          <div className="promo-banner__actions">
            <Link to="/catalog?category=Keyboards" className="btn-primary" style={{ backgroundColor: accent, color: '#ffffff' }}>
              {t('promo.browseKeyboards')}
            </Link>
            <Link to="/catalog" className="btn-secondary" style={{ borderColor: isDark ? '#475569' : '#cbd5e1', color: fg }}>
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
