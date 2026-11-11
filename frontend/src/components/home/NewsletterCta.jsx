import { useState } from 'react';
import { useTheme } from '../../theme/ThemeContext';

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default function NewsletterCta() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';
  const accent = isDark ? '#38bdf8' : '#0ea5e9';

  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');

  const submit = (event) => {
    event.preventDefault();
    if (!EMAIL_PATTERN.test(email.trim())) {
      setStatus('error');
      setMessage('Enter a valid email address.');
      return;
    }
    setStatus('success');
    setMessage('You are on the list. Watch your inbox for new drops and deals.');
    setEmail('');
  };

  return (
    <section className="home-section" aria-label="Newsletter">
      <div
        className="newsletter"
        style={{ borderColor: border, backgroundColor: isDark ? '#1e293b' : '#ffffff' }}
      >
        <div className="newsletter__text">
          <h2 style={{ color: fg }}>New drops, straight to your inbox</h2>
          <p style={{ color: muted }}>
            One short email when new products or deals land. No spam, unsubscribe any time.
          </p>
        </div>

        <form className="newsletter__form" onSubmit={submit} noValidate>
          <label htmlFor="newsletter-email" className="newsletter__label" style={{ color: muted }}>
            Email address
          </label>
          <div className="newsletter__row">
            <input
              id="newsletter-email"
              type="email"
              value={email}
              onChange={event => {
                setEmail(event.target.value);
                if (status !== 'idle') {
                  setStatus('idle');
                  setMessage('');
                }
              }}
              placeholder="you@example.com"
              style={{
                borderColor: border,
                backgroundColor: isDark ? '#0f172a' : '#f8fafc',
                color: fg,
              }}
            />
            <button type="submit" className="btn-primary" style={{ backgroundColor: accent, color: '#ffffff' }}>
              Subscribe
            </button>
          </div>

          {message && (
            <p
              className="newsletter__message"
              role={status === 'error' ? 'alert' : 'status'}
              style={{ color: status === 'error' ? '#ef4444' : (isDark ? '#bbf7d0' : '#15803d') }}
            >
              {message}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
