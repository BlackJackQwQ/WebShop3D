import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';

export default function SectionState({ variant = 'loading', count = 6, message, onRetry }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';

  if (variant === 'loading') {
    return (
      <div className="product-grid product-grid--flush" aria-hidden="true">
        {Array.from({ length: count }, (_, index) => (
          <div
            key={index}
            className="product-skeleton"
            style={{
              borderColor: isDark ? '#334155' : '#e2e8f0',
              backgroundColor: isDark ? '#1e293b' : '#ffffff',
            }}
          />
        ))}
      </div>
    );
  }

  const isError = variant === 'error';

  return (
    <div
      className="product-empty"
      style={{
        borderColor: isError ? (isDark ? '#7f1d1d' : '#fecaca') : (isDark ? '#334155' : '#e2e8f0'),
        color: isError ? (isDark ? '#fecaca' : '#991b1b') : (isDark ? '#94a3b8' : '#64748b'),
      }}
    >
      <p style={{ margin: 0 }}>{message || t('sectionState.nothingHere')}</p>
      {isError && onRetry && (
        <button type="button" className="btn-secondary" style={{ marginTop: '0.75rem' }} onClick={onRetry}>
          {t('sectionState.retry')}
        </button>
      )}
    </div>
  );
}
