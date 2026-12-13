import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { passwordRequirements, passwordStrength } from '../../auth/validation';

const COLORS = ['var(--danger)', 'var(--danger)', 'var(--star)', 'var(--link)', 'var(--success)'];

export default function PasswordStrength({ password, showRequirements = true }) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';
  const { score, labelKey } = passwordStrength(password);
  const requirements = passwordRequirements(password);

  if (!password) return null;

  const activeColor = COLORS[score];
  const checklist = [
    { met: requirements.length, label: t('auth.reqLength') },
    { met: requirements.letterNumber, label: t('auth.reqLetterNumber') },
  ];

  return (
    <div className="auth-strength">
      <div style={{ display: 'flex', gap: '0.3rem' }} aria-hidden="true">
        {[1, 2, 3, 4].map(step => (
          <span
            key={step}
            className="auth-strength__bar"
            style={{
              flex: 1,
              height: '4px',
              borderRadius: '2px',
              backgroundColor: step <= score ? activeColor : 'var(--border)',
              transition: 'background-color 0.2s',
            }}
          />
        ))}
      </div>
      <p className="auth-strength__label">
        {t('auth.passwordStrength')} <strong style={{ color: activeColor }}>{t(labelKey)}</strong>
      </p>

      {showRequirements && (
        <ul className="auth-requirements" aria-label={t('auth.requirementsTitle')}>
          {checklist.map(item => (
            <li key={item.label} className={item.met ? 'is-met' : ''}>
              <span aria-hidden="true">{item.met ? '✓' : '○'}</span>
              <span>{item.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
