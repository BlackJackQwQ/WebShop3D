import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import AuthField from '../components/auth/AuthField';
import AuthNotice from '../components/auth/AuthNotice';
import AuthShell from '../components/auth/AuthShell';
import { validateLogin } from '../auth/validation';
import { authErrorToKey, fieldErrorsToKeys } from '../auth/errors';

export default function LoginPage() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const { user, ready, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isDark = theme === 'dark';

  const from = typeof location.state?.from === 'string' && location.state.from.startsWith('/')
    ? location.state.from
    : '/';

  const [form, setForm] = useState({ identifier: '', password: '' });
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [status, setStatus] = useState('idle');

  const identifierRef = useRef(null);
  const passwordRef = useRef(null);
  const fieldRefs = { identifier: identifierRef, password: passwordRef };

  useEffect(() => {
    if (ready && user) navigate(from, { replace: true });
  }, [ready, user, navigate, from]);

  const focusFirstError = (keys) => {
    const first = keys.find(key => fieldRefs[key]?.current);
    fieldRefs[first]?.current?.focus();
  };

  const set = (key) => (e) => {
    const { value } = e.target;
    setForm(f => ({ ...f, [key]: value }));
    setErrors(prev => (prev[key] ? { ...prev, [key]: undefined } : prev));
    setNotice(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validateLogin(form);

    setErrors(found);

    if (Object.keys(found).length) {
      setNotice({ type: 'error', key: 'auth.pleaseFix' });
      focusFirstError(Object.keys(found));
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
      navigate(from, { replace: true });
    } catch (err) {
      setStatus('idle');
      const fieldKeys = fieldErrorsToKeys(err.fields);
      setErrors(fieldKeys);
      if (Object.keys(fieldKeys).length) focusFirstError(Object.keys(fieldKeys));
      setNotice({ type: 'error', key: authErrorToKey(err, 'login') });
    }
  };

  const submitting = status === 'submitting';

  return (
    <AuthShell
      title={t('auth.welcomeBack')}
      subtitle={t('auth.loginSubtitle')}
      eyebrow={t('auth.account')}
      footer={
        <p className="auth-footer-text">
          {t('auth.dontHaveAccount')}{' '}
          <Link to="/signup" state={{ from: location.state?.from }} className="auth-link" style={{ color: isDark ? '#38bdf8' : '#0ea5e9' }}>
            {t('common.signUp')}
          </Link>
        </p>
      }
    >
      {notice && <AuthNotice type={notice.type}>{t(notice.key, notice.vars)}</AuthNotice>}

      <form onSubmit={handleSubmit} noValidate aria-busy={submitting}>
        <AuthField
          id="login-identifier"
          label={t('auth.usernameOrEmail')}
          type="text"
          value={form.identifier}
          onChange={set('identifier')}
          placeholder={t('auth.emailPlaceholder')}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="next"
          maxLength={100}
          error={errors.identifier ? t(errors.identifier) : undefined}
          disabled={submitting}
          inputRef={identifierRef}
        />

        <AuthField
          id="login-password"
          label={t('auth.password')}
          type="password"
          value={form.password}
          onChange={set('password')}
          placeholder={t('auth.passwordPlaceholder')}
          autoComplete="current-password"
          enterKeyHint="go"
          error={errors.password ? t(errors.password) : undefined}
          disabled={submitting}
          inputRef={passwordRef}
        />

        <div className="auth-options">
          <label htmlFor="login-remember" className="auth-remember">
            <input
              id="login-remember"
              type="checkbox"
              checked={remember}
              onChange={e => setRemember(e.target.checked)}
              style={{ width: '1rem', height: '1rem', accentColor: '#6366f1', cursor: 'pointer' }}
            />
            {t('auth.rememberMe')}
          </label>

          <Link to="/forgot-password" className="auth-link" style={{ color: isDark ? '#38bdf8' : '#0ea5e9' }}>
            {t('auth.forgotPassword')}
          </Link>
        </div>

        <button
          type="submit"
          className="auth-submit btn-primary"
          disabled={submitting}
          style={{ width: '100%' }}
        >
          {submitting ? t('auth.loggingIn') : t('common.logIn')}
        </button>
      </form>
    </AuthShell>
  );
}
