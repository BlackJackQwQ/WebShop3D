import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';

export default function DataNotice({ error, onRetry }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';

  const border = error
    ? (isDark ? '#7f1d1d' : '#fecaca')
    : (isDark ? '#92400e' : '#fde68a');
  const background = error
    ? (isDark ? '#450a0a' : '#fef2f2')
    : (isDark ? '#451a03' : '#fffbeb');
  const color = error
    ? (isDark ? '#fecaca' : '#991b1b')
    : (isDark ? '#fde68a' : '#92400e');

  return (
    <div className="data-notice" role={error ? 'alert' : 'status'} style={{ borderColor: border, backgroundColor: background, color }}>
      <div>
        <strong>{t(error ? 'home.demoErrorTitle' : 'home.demoTitle')}</strong>
        <p>{t(error ? 'home.demoErrorText' : 'home.demoText')}</p>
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
