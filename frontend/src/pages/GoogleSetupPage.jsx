import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useAuth } from '../auth/AuthContext';
import AuthField from '../components/auth/AuthField';
import AuthNotice from '../components/auth/AuthNotice';
import AuthShell from '../components/auth/AuthShell';
import { validateSignup } from '../auth/validation';

export default function GoogleSetupPage() {
  const { theme } = useTheme();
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
  const [notice, setNotice] = useState({ type: 'info', text: 'Please set a username and password to complete your Google sign-up.' });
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
    setErrors(found);

    if (Object.keys(found).length > 0) {
      setNotice({ type: 'error', text: 'Please fix the highlighted fields.' });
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
      setNotice({ type: 'error', text: err.message || 'Failed to complete setup.' });
      if (err.fields) setErrors(err.fields);
    }
  };

  if (loading) {
    return (
      <AuthShell
        title="Signing you in…"
        subtitle="Please wait while we load your Google session."
        eyebrow="Google"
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
        title="Setup required"
        subtitle="Please sign in with Google first."
        eyebrow="Google"
        footer={
          <Link to="/login" style={{ color: isDark ? '#38bdf8' : '#0ea5e9', fontWeight: 600, fontSize: '0.9rem' }}>
            Back to Log In
          </Link>
        }
      >
        <AuthNotice type="info">
          Google sign-in starts on the login page. Once your Google account is connected, you will be sent here to finish setup.
        </AuthNotice>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Complete your account"
      subtitle={`Signed in as ${user.email} via Google. Set a username and password.`}
      eyebrow="Google setup"
      asideTitle="One last step before you start shopping."
    >
      {notice && <AuthNotice type={notice.type}>{notice.text}</AuthNotice>}

      <form onSubmit={handleSubmit} noValidate>
        <AuthField
          id="setup-username"
          label="Username"
          type="text"
          value={form.username}
          onChange={setField('username')}
          placeholder="johndoe"
          autoComplete="username"
          maxLength={50}
          error={errors.username}
          disabled={status === 'submitting'}
        />

        <AuthField
          id="setup-password"
          label="Password"
          type="password"
          value={form.password}
          onChange={setField('password')}
          placeholder="At least 8 characters"
          autoComplete="new-password"
          error={errors.password}
          disabled={status === 'submitting'}
        />

        <AuthField
          id="setup-confirm"
          label="Confirm Password"
          type="password"
          value={form.confirm}
          onChange={setField('confirm')}
          placeholder="Re-enter your password"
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
          {status === 'submitting' ? 'Saving…' : 'Complete Setup'}
        </button>
      </form>
    </AuthShell>
  );
}
