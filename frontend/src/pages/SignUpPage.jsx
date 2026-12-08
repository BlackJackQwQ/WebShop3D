import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import AuthField from '../components/auth/AuthField';
import AuthNotice from '../components/auth/AuthNotice';
import AuthShell from '../components/auth/AuthShell';
import PasswordStrength from '../components/auth/PasswordStrength';
import { validateSignup } from '../auth/validation';
import { authErrorToKey, fieldErrorsToKeys } from '../auth/errors';

const EMPTY_FORM = {
  first_name: '',
  last_name: '',
  username: '',
  email: '',
  password: '',
  confirm: '',
};

export default function SignUpPage() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const { user, ready, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isDark = theme === 'dark';

  const from = typeof location.state?.from === 'string' && location.state.from.startsWith('/')
    ? location.state.from
    : '/';

  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [status, setStatus] = useState('idle');

  const firstNameRef = useRef(null);
  const lastNameRef = useRef(null);
  const usernameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);

  const fieldRefs = {
    first_name: firstNameRef,
    last_name: lastNameRef,
    username: usernameRef,
    email: emailRef,
    password: passwordRef,
    confirm: confirmRef,
  };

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
    setNotice(null);
    setErrors(prev => {
      if (!prev[key] && !(key === 'password' && prev.confirm)) return prev;
      return { ...prev, [key]: undefined, ...(key === 'password' ? { confirm: undefined } : {}) };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validateSignup(form);

    setErrors(found);

    if (Object.keys(found).length) {
      setNotice({ type: 'error', key: 'auth.pleaseFix' });
      focusFirstError(Object.keys(found));
      return;
    }

    setStatus('submitting');
    setNotice(null);

    try {
      await register({
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
      });
      navigate(from, { replace: true });
    } catch (err) {
      setStatus('idle');
      const fieldKeys = fieldErrorsToKeys(err.fields);
      setErrors(fieldKeys);
      if (Object.keys(fieldKeys).length) focusFirstError(Object.keys(fieldKeys));
      setNotice({ type: 'error', key: authErrorToKey(err, 'register') });
    }
  };

  const submitting = status === 'submitting';

  return (
    <AuthShell
      title={t('auth.createAccount')}
      subtitle={t('auth.signupSubtitle')}
      eyebrow={t('auth.newAccount')}
      asideTitle={t('auth.signupAside')}
      footer={
        <p className="auth-footer-text">
          {t('auth.alreadyHaveAccount')}{' '}
          <Link to="/login" state={{ from: location.state?.from }} className="auth-link" style={{ color: isDark ? '#38bdf8' : '#0ea5e9' }}>
            {t('common.logIn')}
          </Link>
        </p>
      }
    >
      {notice && <AuthNotice type={notice.type}>{t(notice.key, notice.vars)}</AuthNotice>}

      <form onSubmit={handleSubmit} noValidate aria-busy={submitting}>
        <p className="auth-section-label">{t('auth.sectionDetails')}</p>

        <div className="auth-row">
          <AuthField
            id="signup-first-name"
            label={t('auth.firstName')}
            type="text"
            value={form.first_name}
            onChange={set('first_name')}
            placeholder={t('auth.firstNamePlaceholder')}
            autoComplete="given-name"
            autoCapitalize="words"
            maxLength={50}
            error={errors.first_name ? t(errors.first_name) : undefined}
            disabled={submitting}
            inputRef={firstNameRef}
          />

          <AuthField
            id="signup-last-name"
            label={t('auth.lastName')}
            type="text"
            value={form.last_name}
            onChange={set('last_name')}
            placeholder={t('auth.lastNamePlaceholder')}
            autoComplete="family-name"
            autoCapitalize="words"
            maxLength={50}
            error={errors.last_name ? t(errors.last_name) : undefined}
            disabled={submitting}
            inputRef={lastNameRef}
          />
        </div>

        <AuthField
          id="signup-username"
          label={t('auth.username')}
          type="text"
          value={form.username}
          onChange={set('username')}
          placeholder={t('auth.usernamePlaceholder')}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={50}
          hint={t('validation.usernameRule')}
          error={errors.username ? t(errors.username) : undefined}
          disabled={submitting}
          inputRef={usernameRef}
        />

        <AuthField
          id="signup-email"
          label={t('auth.email')}
          type="email"
          value={form.email}
          onChange={set('email')}
          placeholder={t('auth.emailPlaceholder')}
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={100}
          error={errors.email ? t(errors.email) : undefined}
          disabled={submitting}
          inputRef={emailRef}
        />

        <p className="auth-section-label">{t('auth.sectionSecurity')}</p>

        <AuthField
          id="signup-password"
          label={t('auth.password')}
          type="password"
          value={form.password}
          onChange={set('password')}
          placeholder={t('auth.passwordHint')}
          autoComplete="new-password"
          error={errors.password ? t(errors.password) : undefined}
          disabled={submitting}
          inputRef={passwordRef}
        />
        <PasswordStrength password={form.password} />

        <AuthField
          id="signup-confirm"
          label={t('auth.confirmPassword')}
          type="password"
          value={form.confirm}
          onChange={set('confirm')}
          placeholder={t('auth.confirmPlaceholder')}
          autoComplete="new-password"
          error={errors.confirm ? t(errors.confirm) : undefined}
          disabled={submitting}
          inputRef={confirmRef}
        />

        <button
          type="submit"
          className="auth-submit btn-primary"
          disabled={submitting}
          style={{ width: '100%' }}
        >
          {submitting ? t('auth.creatingAccount') : t('common.signUp')}
        </button>
      </form>
    </AuthShell>
  );
}
