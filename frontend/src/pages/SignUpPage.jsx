import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useAuth } from '../auth/AuthContext';
import AuthField from '../components/auth/AuthField';
import AuthNotice from '../components/auth/AuthNotice';
import AuthShell from '../components/auth/AuthShell';
import PasswordStrength from '../components/auth/PasswordStrength';
import { localizeErrors, validateSignup } from '../auth/validation';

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
  const { register } = useAuth();
  const navigate = useNavigate();
  const isDark = theme === 'dark';

  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(null);
  const [status, setStatus] = useState('idle');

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
    setErrors(localizeErrors(found, t));

    if (Object.keys(found).length) {
      setNotice({ type: 'error', text: t('auth.pleaseFix') });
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
      navigate('/', { replace: true });
    } catch (err) {
      setStatus('idle');
      if (err.fields) setErrors(err.fields);
      setNotice({ type: 'error', text: err.message });
    }
  };

  return (
    <AuthShell
      title={t('auth.createAccount')}
      subtitle={t('auth.signupSubtitle')}
      eyebrow={t('auth.newAccount')}
      asideTitle={t('auth.signupAside')}
      footer={
        <p style={{ textAlign: 'center', margin: 0, fontSize: '0.9rem' }}>
          {t('auth.alreadyHaveAccount')}{' '}
          <Link to="/login" style={{ color: isDark ? '#38bdf8' : '#0ea5e9', fontWeight: 600 }}>
            {t('common.logIn')}
          </Link>
        </p>
      }
    >
      {notice && <AuthNotice type={notice.type}>{notice.text}</AuthNotice>}

      <form onSubmit={handleSubmit} noValidate>
        <div className="auth-row">
          <AuthField
            id="signup-first-name"
            label={t('auth.firstName')}
            type="text"
            value={form.first_name}
            onChange={set('first_name')}
            placeholder={t('auth.firstNamePlaceholder')}
            autoComplete="given-name"
            maxLength={50}
            error={errors.first_name}
            disabled={status === 'submitting'}
          />

          <AuthField
            id="signup-last-name"
            label={t('auth.lastName')}
            type="text"
            value={form.last_name}
            onChange={set('last_name')}
            placeholder={t('auth.lastNamePlaceholder')}
            autoComplete="family-name"
            maxLength={50}
            error={errors.last_name}
            disabled={status === 'submitting'}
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
          maxLength={50}
          hint={t('auth.passwordRule')}
          error={errors.username}
          disabled={status === 'submitting'}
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
          maxLength={100}
          error={errors.email}
          disabled={status === 'submitting'}
        />

        <AuthField
          id="signup-password"
          label={t('auth.password')}
          type="password"
          value={form.password}
          onChange={set('password')}
          placeholder={t('auth.passwordHint')}
          autoComplete="new-password"
          error={errors.password}
          disabled={status === 'submitting'}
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
          error={errors.confirm}
          disabled={status === 'submitting'}
        />

        <button
          type="submit"
          className="auth-submit btn-primary"
          disabled={status === 'submitting'}
          style={{ width: '100%', padding: '0.8rem', fontSize: '1rem', borderRadius: '0.5rem' }}
        >
          {status === 'submitting' ? t('auth.creatingAccount') : t('common.signUp')}
        </button>
      </form>
    </AuthShell>
  );
}
