import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';

export default function SectionState({ variant = 'loading', count = 6, message }) {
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

  return (
    <div
      className="product-empty"
      style={{ borderColor: isDark ? '#334155' : '#e2e8f0', color: isDark ? '#94a3b8' : '#64748b' }}
    >
      {message || t('sectionState.nothingHere')}
    </div>
  );
}
