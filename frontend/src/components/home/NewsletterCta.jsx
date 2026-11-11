import { useState } from 'react';
import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default function NewsletterCta() {
  const { theme } = useTheme();
  const { t } = useLanguage();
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
      setMessage(t('newsletter.invalidEmail'));
      return;
    }
    setStatus('success');
    setMessage(t('newsletter.success'));
    setEmail('');
  };

  return (
    <section className="home-section" aria-label={t('newsletter.aria')}>
      <div
        className="newsletter"
        style={{ borderColor: border, backgroundColor: isDark ? '#1e293b' : '#ffffff' }}
      >
        <div className="newsletter__text">
          <h2 style={{ color: fg }}>{t('newsletter.title')}</h2>
          <p style={{ color: muted }}>{t('newsletter.text')}</p>
        </div>

        <form className="newsletter__form" onSubmit={submit} noValidate>
          <label htmlFor="newsletter-email" className="newsletter__label" style={{ color: muted }}>
            {t('newsletter.label')}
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
              placeholder={t('newsletter.placeholder')}
              style={{
                borderColor: border,
                backgroundColor: isDark ? '#0f172a' : '#f8fafc',
                color: fg,
              }}
            />
            <button type="submit" className="btn-primary" style={{ backgroundColor: accent, color: '#ffffff' }}>
              {t('newsletter.subscribe')}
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
