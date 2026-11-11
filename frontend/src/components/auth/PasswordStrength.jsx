import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { passwordStrength } from '../../auth/validation';

const COLORS = ['#ef4444', '#ef4444', '#f59e0b', '#3b82f6', '#22c55e'];

export default function PasswordStrength({ password }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';
  const { score, labelKey } = passwordStrength(password);

  if (!password) return null;

  const activeColor = COLORS[score];

  return (
    <div style={{ margin: '-0.35rem 0 0.9rem' }}>
      <div style={{ display: 'flex', gap: '0.3rem' }} aria-hidden="true">
        {[1, 2, 3, 4].map(step => (
          <span
            key={step}
            style={{
              flex: 1,
              height: '4px',
              borderRadius: '2px',
              backgroundColor: step <= score ? activeColor : isDark ? '#334155' : '#e2e8f0',
              transition: 'background-color 0.2s',
            }}
          />
        ))}
      </div>
      <p
        style={{
          margin: '0.3rem 0 0',
          fontSize: '0.72rem',
          color: isDark ? '#94a3b8' : '#64748b',
        }}
      >
        {t('auth.passwordStrength')} <strong style={{ color: activeColor }}>{t(labelKey)}</strong>
      </p>
    </div>
  );
}
