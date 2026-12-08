import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';

/**
 * Error banner shown when the live catalogue cannot be loaded. The storefront
 * never swaps in sample products, so this is the only catalogue fallback.
 */
export default function DataNotice({ onRetry }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';

  const border = isDark ? '#7f1d1d' : '#fecaca';
  const background = isDark ? '#450a0a' : '#fef2f2';
  const color = isDark ? '#fecaca' : '#991b1b';

  return (
    <div
      className="data-notice"
      role="alert"
      style={{ borderColor: border, backgroundColor: background, color }}
    >
      <div>
        <strong>{t('home.demoErrorTitle')}</strong>
        <p>{t('home.demoErrorText')}</p>
      </div>
      <button
        type="button"
        className="data-notice__retry"
        onClick={onRetry}
        style={{ borderColor: color, color }}
      >
        {t('home.retry')}
      </button>
    </div>
  );
}
