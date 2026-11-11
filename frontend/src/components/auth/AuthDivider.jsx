import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';

export default function AuthDivider({ label }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', margin: '1.25rem 0' }}>
      <span style={{ flex: 1, height: '1px', backgroundColor: isDark ? '#334155' : '#e2e8f0' }} />
      <span style={{ fontSize: '0.8rem', color: isDark ? '#64748b' : '#94a3b8' }}>{label || t('common.or')}</span>
      <span style={{ flex: 1, height: '1px', backgroundColor: isDark ? '#334155' : '#e2e8f0' }} />
    </div>
  );
}
