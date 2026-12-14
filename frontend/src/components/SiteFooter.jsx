import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';

export default function SiteFooter() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';

  const links = [
    { to: '/catalog', label: t('common.catalog') },
    { to: '/wishlist', label: t('wishlist.nav') },
    { to: '/vouchers', label: t('vouchers.title') },
    { to: '/wallet', label: t('wallet.title') },
    { to: '/credits', label: t('credits.title') },
    { to: '/notifications', label: t('notifications.title') },
    { to: '/vip', label: t('membership.title') },
    { to: '/history', label: t('common.history') },
    { to: '/profile', label: t('common.profile') },
    { to: '/system', label: t('system.nav') },
    { to: '/login', label: t('common.logIn') },
  ];

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const link = 'var(--link)';

  return (
    <footer
      className="site-footer"
      style={{ borderTopColor: border, color: fg, backgroundColor: 'var(--bg)' }}
    >
      <div className="site-footer-inner">
        <div>
          <strong style={{ fontSize: '1rem' }}>WebShop3D</strong>
          <p style={{ margin: '0.35rem 0 0', color: muted, fontSize: '0.85rem', lineHeight: 1.5 }}>
            {t('footer.tagline')}
          </p>
        </div>

        <nav className="site-footer-links" aria-label={t('footer.aria')}>
          {links.map(item => (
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
