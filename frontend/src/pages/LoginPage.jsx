import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../auth/AuthContext';
import AuthField from '../components/auth/AuthField';
import AuthNotice from '../components/auth/AuthNotice';
import AuthShell from '../components/auth/AuthShell';
import { validateLogin } from '../auth/validation';

export default function LoginPage() {
  const { theme } = useTheme();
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
    setErrors(found);

    if (Object.keys(found).length) {
      setNotice({ type: 'error', text: 'Please fix the highlighted fields.' });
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
      title="Welcome back"
      subtitle="Log in to your WebShop3D account"
      eyebrow="Account"
      footer={
        <p style={{ textAlign: 'center', margin: 0, fontSize: '0.9rem' }}>
          Don&apos;t have an account?{' '}
          <Link to="/signup" style={{ color: isDark ? '#38bdf8' : '#0ea5e9', fontWeight: 600 }}>
            Sign Up
          </Link>
        </p>
      }
    >
      {notice && <AuthNotice type={notice.type}>{notice.text}</AuthNotice>}

      <form onSubmit={handleSubmit} noValidate>
        <AuthField
          id="login-identifier"
          label="Username or Email"
          type="text"
          value={form.identifier}
          onChange={set('identifier')}
          placeholder="you@example.com"
          autoComplete="username"
          maxLength={100}
          error={errors.identifier}
          disabled={status === 'submitting'}
        />

        <AuthField
          id="login-password"
          label="Password"
          type="password"
          value={form.password}
          onChange={set('password')}
          placeholder="Enter your password"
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
            Remember me
          </label>

          <button
            type="button"
            className="auth-link"
            onClick={() =>
              setNotice({
                type: 'info',
                text: 'Password reset needs the mail backend, which is not connected yet.',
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
            Forgot password?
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
          {status === 'submitting' ? 'Logging in…' : 'Log In'}
        </button>
      </form>
    </AuthShell>
  );
}
