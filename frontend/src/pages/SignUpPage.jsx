import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../auth/AuthContext';
import AuthField from '../components/auth/AuthField';
import AuthNotice from '../components/auth/AuthNotice';
import AuthShell from '../components/auth/AuthShell';
import PasswordStrength from '../components/auth/PasswordStrength';
import { validateSignup } from '../auth/validation';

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
    setErrors(found);

    if (Object.keys(found).length) {
      setNotice({ type: 'error', text: 'Please fix the highlighted fields.' });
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
      title="Create account"
      subtitle="Join WebShop3D today"
      eyebrow="New account"
      asideTitle="Create an account and keep everything in sync."
      footer={
        <p style={{ textAlign: 'center', margin: 0, fontSize: '0.9rem' }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: isDark ? '#38bdf8' : '#0ea5e9', fontWeight: 600 }}>
            Log In
          </Link>
        </p>
      }
    >
      {notice && <AuthNotice type={notice.type}>{notice.text}</AuthNotice>}

      <form onSubmit={handleSubmit} noValidate>
        <div className="auth-row">
          <AuthField
            id="signup-first-name"
            label="First Name"
            type="text"
            value={form.first_name}
            onChange={set('first_name')}
            placeholder="John"
            autoComplete="given-name"
            maxLength={50}
            error={errors.first_name}
            disabled={status === 'submitting'}
          />

          <AuthField
            id="signup-last-name"
            label="Last Name"
            type="text"
            value={form.last_name}
            onChange={set('last_name')}
            placeholder="Doe"
            autoComplete="family-name"
            maxLength={50}
            error={errors.last_name}
            disabled={status === 'submitting'}
          />
        </div>

        <AuthField
          id="signup-username"
          label="Username"
          type="text"
          value={form.username}
          onChange={set('username')}
          placeholder="johndoe"
          autoComplete="username"
          maxLength={50}
          hint="3-50 characters: letters, numbers, dot, dash or underscore."
          error={errors.username}
          disabled={status === 'submitting'}
        />

        <AuthField
          id="signup-email"
          label="Email"
          type="email"
          value={form.email}
          onChange={set('email')}
          placeholder="you@example.com"
          autoComplete="email"
          inputMode="email"
          maxLength={100}
          error={errors.email}
          disabled={status === 'submitting'}
        />

        <AuthField
          id="signup-password"
          label="Password"
          type="password"
          value={form.password}
          onChange={set('password')}
          placeholder="At least 8 characters"
          autoComplete="new-password"
          error={errors.password}
          disabled={status === 'submitting'}
        />
        <PasswordStrength password={form.password} />

        <AuthField
          id="signup-confirm"
          label="Confirm Password"
          type="password"
          value={form.confirm}
          onChange={set('confirm')}
          placeholder="Re-enter your password"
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
          {status === 'submitting' ? 'Creating account…' : 'Sign Up'}
        </button>
      </form>
    </AuthShell>
  );
}
