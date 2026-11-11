import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import AuthField from '../components/auth/AuthField';
import AuthNotice from '../components/auth/AuthNotice';
import AuthShell from '../components/auth/AuthShell';
import { localizeErrors, validateSignup } from '../auth/validation';

export default function GoogleSetupPage() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const { user, refresh } = useAuth();
  const navigate = useNavigate();
  const isDark = theme === 'dark';
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) { setLoading(false); return; }
    if (refresh) {
      refresh().finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [user, refresh]);

  const [form, setForm] = useState({
    username: user?.username || '',
    password: '',
    confirm: '',
  });
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState({ type: 'info', text: t('googleSetup.notice') });
  const [status, setStatus] = useState('idle');

  const setField = (key) => (e) => {
    const v = e.target.value;
    setForm(f => ({ ...f, [key]: v }));
    setErrors(prev => ({ ...prev, [key]: undefined, ...(key === 'password' ? { confirm: undefined } : {}) }));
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
    setErrors(localizeErrors(found, t));

    if (Object.keys(found).length > 0) {
      setNotice({ type: 'error', text: t('auth.pleaseFix') });
      return;
    }

    setStatus('submitting');
    try {
      // Update username first
      await fetch('/api/auth/update-username', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: form.username.trim() }),
      });

      // Update password
      await fetch('/api/auth/update-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: form.password, confirm: form.confirm }),
      });

      await refresh();
      navigate('/', { replace: true });
    } catch (err) {
      setStatus('idle');
      setNotice({ type: 'error', text: err.message || t('googleSetup.failed') });
      if (err.fields) setErrors(err.fields);
    }
  };

  if (loading) {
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
          <Link to="/login" style={{ color: isDark ? '#38bdf8' : '#0ea5e9', fontWeight: 600, fontSize: '0.9rem' }}>
            {t('googleSetup.backToLogin')}
          </Link>
        }
      >
        <AuthNotice type="info">{t('googleSetup.info')}</AuthNotice>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={t('googleSetup.completeAccount')}
      subtitle={t('googleSetup.signedInAs', { email: user.email })}
      eyebrow={t('googleSetup.eyebrow')}
      asideTitle={t('googleSetup.asideTitle')}
    >
      {notice && <AuthNotice type={notice.type}>{notice.text}</AuthNotice>}

      <form onSubmit={handleSubmit} noValidate>
        <AuthField
          id="setup-username"
          label={t('googleSetup.username')}
          type="text"
          value={form.username}
          onChange={setField('username')}
          placeholder={t('auth.usernamePlaceholder')}
          autoComplete="username"
          maxLength={50}
          error={errors.username}
          disabled={status === 'submitting'}
        />

        <AuthField
          id="setup-password"
          label={t('auth.password')}
          type="password"
          value={form.password}
          onChange={setField('password')}
          placeholder={t('auth.passwordHint')}
          autoComplete="new-password"
          error={errors.password}
          disabled={status === 'submitting'}
        />

        <AuthField
          id="setup-confirm"
          label={t('auth.confirmPassword')}
          type="password"
          value={form.confirm}
          onChange={setField('confirm')}
          placeholder={t('auth.confirmPlaceholder')}
          autoComplete="new-password"
          error={errors.confirm}
          disabled={status === 'submitting'}
        />

        <button
          type="submit"
          className="btn-primary"
          disabled={status === 'submitting'}
          style={{ width: '100%', padding: '0.8rem', fontSize: '1rem', borderRadius: '0.5rem', cursor: status === 'submitting' ? 'progress' : 'pointer' }}
        >
          {status === 'submitting' ? t('common.saving') : t('googleSetup.completeSetup')}
        </button>
      </form>
    </AuthShell>
  );
}
