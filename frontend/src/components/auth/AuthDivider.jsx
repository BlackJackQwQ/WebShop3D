import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';

export default function AuthDivider({ label }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', margin: '1.25rem 0' }}>
      <span style={{ flex: 1, height: '1px', backgroundColor: 'var(--border)' }} />
      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{label || t('common.or')}</span>
      <span style={{ flex: 1, height: '1px', backgroundColor: 'var(--border)' }} />
    </div>
  );
}
