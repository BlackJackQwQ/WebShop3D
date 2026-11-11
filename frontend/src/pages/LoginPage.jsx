import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import AuthField from '../components/auth/AuthField';
import AuthNotice from '../components/auth/AuthNotice';
import AuthShell from '../components/auth/AuthShell';
import { localizeErrors, validateLogin } from '../auth/validation';

export default function LoginPage() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const { login } = useAuth();
  const navigate = useNavigate();
  const isDark = theme === 'dark';

  const [form, setForm] = useState({ identifier: '', password: '' });
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [status, setStatus] = useState('idle');

  const set = (key) => (e) => {
    const { value } = e.target;
    setForm(f => ({ ...f, [key]: value }));
    setErrors(prev => (prev[key] ? { ...prev, [key]: undefined } : prev));
    setNotice(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validateLogin(form);
    setErrors(localizeErrors(found, t));

    if (Object.keys(found).length) {
      setNotice({ type: 'error', text: t('auth.pleaseFix') });
      return;
    }

    setStatus('submitting');
    setNotice(null);

    try {
      await login({
        identifier: form.identifier.trim(),
        password: form.password,
        remember,
      });
      navigate('/', { replace: true });
    } catch (err) {
      setStatus('idle');
      if (err.fields) setErrors(err.fields);
      setNotice({ type: 'error', text: err.message });
    }
  };

  return (
    <AuthShell
      title={t('auth.welcomeBack')}
      subtitle={t('auth.loginSubtitle')}
      eyebrow={t('auth.account')}
      footer={
        <p style={{ textAlign: 'center', margin: 0, fontSize: '0.9rem' }}>
          {t('auth.dontHaveAccount')}{' '}
          <Link to="/signup" style={{ color: isDark ? '#38bdf8' : '#0ea5e9', fontWeight: 600 }}>
            {t('common.signUp')}
          </Link>
        </p>
      }
    >
      {notice && <AuthNotice type={notice.type}>{notice.text}</AuthNotice>}

      <form onSubmit={handleSubmit} noValidate>
        <AuthField
          id="login-identifier"
          label={t('auth.usernameOrEmail')}
          type="text"
          value={form.identifier}
          onChange={set('identifier')}
          placeholder={t('auth.emailPlaceholder')}
          autoComplete="username"
          maxLength={100}
          error={errors.identifier}
          disabled={status === 'submitting'}
        />

        <AuthField
          id="login-password"
          label={t('auth.password')}
          type="password"
          value={form.password}
          onChange={set('password')}
          placeholder={t('auth.passwordPlaceholder')}
          autoComplete="current-password"
          error={errors.password}
          disabled={status === 'submitting'}
        />

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            flexWrap: 'wrap',
            margin: '0.25rem 0 1.1rem',
          }}
        >
          <label
            htmlFor="login-remember"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              fontSize: '0.82rem',
              color: isDark ? '#cbd5e1' : '#475569',
              cursor: 'pointer',
            }}
          >
            <input
              id="login-remember"
              type="checkbox"
              checked={remember}
              onChange={e => setRemember(e.target.checked)}
              style={{ width: '1rem', height: '1rem', accentColor: '#6366f1', cursor: 'pointer' }}
            />
            {t('auth.rememberMe')}
          </label>

          <button
            type="button"
            className="auth-link"
            onClick={() =>
              setNotice({
                type: 'info',
                text: t('auth.resetUnavailable'),
              })
            }
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              fontSize: '0.82rem',
              fontWeight: 600,
              color: isDark ? '#38bdf8' : '#0ea5e9',
              cursor: 'pointer',
              fontFamily: 'inherit',
            }}
          >
            {t('auth.forgotPassword')}
          </button>
        </div>

        <button
          type="submit"
          className="btn-primary"
          disabled={status === 'submitting'}
          style={{
            width: '100%',
            opacity: status === 'submitting' ? 0.7 : 1,
            cursor: status === 'submitting' ? 'progress' : 'pointer',
            fontSize: '1rem',
            padding: '0.8rem',
            borderRadius: '0.5rem',
          }}
        >
          {status === 'submitting' ? t('auth.loggingIn') : t('common.logIn')}
        </button>
      </form>
    </AuthShell>
  );
}
