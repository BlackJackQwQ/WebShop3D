import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import AuthField from '../components/auth/AuthField';
import AuthNotice from '../components/auth/AuthNotice';
import AuthShell from '../components/auth/AuthShell';
import PasswordStrength from '../components/auth/PasswordStrength';
import { validateSignup } from '../auth/validation';
import { authErrorToKey, fieldErrorsToKeys } from '../auth/errors';

export default function GoogleSetupPage() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const { user, ready, updateUsername, updatePassword } = useAuth();
  const navigate = useNavigate();
  const isDark = theme === 'dark';

  const [form, setForm] = useState({ username: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState({ type: 'info', key: 'googleSetup.notice' });
  const [status, setStatus] = useState('idle');

  const usernameRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmRef = useRef(null);
  const fieldRefs = { username: usernameRef, password: passwordRef, confirm: confirmRef };

  useEffect(() => {
    if (!user?.username) return;
    setForm(current => (current.username ? current : { ...current, username: user.username }));
  }, [user?.username]);

  const focusFirstError = (keys) => {
    const first = keys.find(key => fieldRefs[key]?.current);
    fieldRefs[first]?.current?.focus();
  };

  const setField = (key) => (e) => {
    const value = e.target.value;
    setForm(f => ({ ...f, [key]: value }));
    setNotice(null);
    setErrors(prev => ({
      ...prev,
      [key]: undefined,
      ...(key === 'password' ? { confirm: undefined } : {}),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const found = validateSignup({
      username: form.username,
      email: user?.email || '',
      first_name: user?.first_name || '',
      last_name: user?.last_name || '',
      password: form.password,
      confirm: form.confirm,
    });

    setErrors(found);

    if (Object.keys(found).length) {
      setNotice({ type: 'error', key: 'auth.pleaseFix' });
      focusFirstError(Object.keys(found));
      return;
    }

    setStatus('submitting');
    setNotice(null);

    try {
      await updateUsername({ username: form.username.trim() });
      await updatePassword({
        newPassword: form.password,
        confirmPassword: form.confirm,
      });
      navigate('/', { replace: true });
    } catch (err) {
      setStatus('idle');
      const fieldKeys = fieldErrorsToKeys(err.fields);
      setErrors(fieldKeys);
      if (Object.keys(fieldKeys).length) focusFirstError(Object.keys(fieldKeys));
      setNotice({ type: 'error', key: authErrorToKey(err, 'setup') });
    }
  };

  if (!ready) {
    return (
      <AuthShell
        title={t('googleSetup.signingIn')}
        subtitle={t('googleSetup.loadingSubtitle')}
        eyebrow={t('googleSetup.google')}
      >
        <div className="auth-loading" aria-hidden="true">
          <span /><span /><span />
        </div>
      </AuthShell>
    );
  }

  if (!user) {
    return (
      <AuthShell
        title={t('googleSetup.setupRequired')}
        subtitle={t('googleSetup.signInFirst')}
        eyebrow={t('googleSetup.google')}
        footer={
          <div className="auth-footer-actions">
            <Link to="/login" className="auth-link" style={{ color: isDark ? '#38bdf8' : '#0ea5e9' }}>
              {t('googleSetup.backToLogin')}
            </Link>
          </div>
        }
      >
        <AuthNotice type="info">{t('googleSetup.info')}</AuthNotice>
      </AuthShell>
    );
  }

  if (user.has_password) {
    return (
      <AuthShell
        title={t('googleSetup.alreadySetUp')}
        subtitle={t('googleSetup.alreadySetUpBody')}
        eyebrow={t('googleSetup.eyebrow')}
        asideTitle={t('googleSetup.asideTitle')}
        footer={
          <div className="auth-footer-actions">
            <Link to="/" className="auth-link" style={{ color: isDark ? '#38bdf8' : '#0ea5e9' }}>
              {t('googleSetup.goHome')}
            </Link>
            <Link to="/profile#security" className="auth-link" style={{ color: isDark ? '#38bdf8' : '#0ea5e9' }}>
              {t('auth.openSecurity')}
            </Link>
          </div>
        }
      >
        <AuthNotice type="info">{t('googleSetup.alreadySetUpBody')}</AuthNotice>
      </AuthShell>
    );
  }

  const submitting = status === 'submitting';

  return (
    <AuthShell
      title={t('googleSetup.completeAccount')}
      subtitle={t('googleSetup.signedInAs', { email: user.email })}
      eyebrow={t('googleSetup.eyebrow')}
      asideTitle={t('googleSetup.asideTitle')}
    >
      {notice && <AuthNotice type={notice.type}>{t(notice.key, notice.vars)}</AuthNotice>}

      <form onSubmit={handleSubmit} noValidate aria-busy={submitting}>
        <AuthField
          id="setup-username"
          label={t('googleSetup.username')}
          type="text"
          value={form.username}
          onChange={setField('username')}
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
          id="setup-password"
          label={t('auth.password')}
          type="password"
          value={form.password}
          onChange={setField('password')}
          placeholder={t('auth.passwordHint')}
          autoComplete="new-password"
          error={errors.password ? t(errors.password) : undefined}
          disabled={submitting}
          inputRef={passwordRef}
        />
        <PasswordStrength password={form.password} />

        <AuthField
          id="setup-confirm"
          label={t('auth.confirmPassword')}
          type="password"
          value={form.confirm}
          onChange={setField('confirm')}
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
          {submitting ? t('common.saving') : t('googleSetup.completeSetup')}
        </button>
      </form>
    </AuthShell>
  );
}
