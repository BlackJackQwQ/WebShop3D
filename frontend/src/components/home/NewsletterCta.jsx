import { useState } from 'react';
import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { newsletterApi } from '../../api/client';

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export default function NewsletterCta() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const accent = 'var(--accent)';

  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    const value = email.trim();

    if (!EMAIL_PATTERN.test(value)) {
      setStatus('error');
      setMessage(t('newsletter.invalidEmail'));
      return;
    }

    setStatus('loading');
    setMessage('');

    try {
      const data = await newsletterApi.subscribe(value);
      setStatus('success');
      setMessage(data?.already_subscribed ? t('newsletter.already') : t('newsletter.success'));
      setEmail('');
    } catch (error) {
      setStatus('error');
      setMessage(
        error?.fields?.email ? t('newsletter.invalidEmail') : t('newsletter.failed')
      );
    }
  };

  const messageColor = status === 'error'
    ? 'var(--danger)'
    : status === 'success'
      ? ('var(--success)')
      : muted;

  return (
    <section className="home-section" aria-label={t('newsletter.aria')}>
      <div
        className="newsletter"
        style={{ borderColor: border, backgroundColor: 'var(--surface)' }}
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
                backgroundColor: 'var(--bg)',
                color: fg,
              }}
            />
            <button type="submit" className="btn-primary" disabled={status === 'loading'} style={{ backgroundColor: accent, color: 'var(--on-accent)' }}>
              {status === 'loading' ? t('newsletter.sending') : t('newsletter.subscribe')}
            </button>
          </div>

          {message && (
            <p
              className="newsletter__message"
              role={status === 'error' ? 'alert' : 'status'}
              style={{ color: messageColor }}
            >
              {message}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
