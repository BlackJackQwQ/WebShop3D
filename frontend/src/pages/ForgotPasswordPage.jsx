import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import AuthNotice from '../components/auth/AuthNotice';
import AuthShell from '../components/auth/AuthShell';

export default function ForgotPasswordPage() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const { user, ready } = useAuth();
  const isDark = theme === 'dark';
  const linkColor = isDark ? '#38bdf8' : '#0ea5e9';

  const steps = ready && user
    ? ['forgotPassword.step2', 'forgotPassword.step3']
    : ['forgotPassword.step1', 'forgotPassword.step2', 'forgotPassword.step3'];

  return (
    <AuthShell
      title={t('forgotPassword.title')}
      subtitle={t('forgotPassword.subtitle')}
      eyebrow={t('forgotPassword.eyebrow')}
      asideTitle={t('forgotPassword.asideTitle')}
      footer={
        <div className="auth-footer-actions">
          {ready && user ? (
            <Link to="/profile#security" className="auth-link" style={{ color: linkColor }}>
              {t('forgotPassword.openSecurity')}
            </Link>
          ) : (
            <Link to="/login" className="auth-link" style={{ color: linkColor }}>
              {t('forgotPassword.backToLogin')}
            </Link>
          )}
          <Link to="/" className="auth-link" style={{ color: linkColor }}>
            {t('forgotPassword.backToStore')}
          </Link>
        </div>
      }
    >
      <AuthNotice type="info">{t('forgotPassword.notice')}</AuthNotice>

      <ol className="auth-steps">
        {steps.map(step => (
          <li key={step}>{t(step)}</li>
        ))}
      </ol>
    </AuthShell>
  );
}
