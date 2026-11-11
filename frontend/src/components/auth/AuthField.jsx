import { useState } from 'react';
import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';

export default function AuthField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  error,
  hint,
  autoComplete,
  maxLength,
  inputMode,
  disabled,
}) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';
  const [revealed, setRevealed] = useState(false);

  const isPassword = type === 'password';
  const inputType = isPassword && revealed ? 'text' : type;
  const messageId = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div style={{ marginBottom: '0.9rem' }}>
      <label
        htmlFor={id}
        style={{
          display: 'block',
          marginBottom: '0.35rem',
          fontSize: '0.85rem',
          fontWeight: 600,
          color: isDark ? '#cbd5e1' : '#334155',
        }}
      >
        {label}
      </label>

      <div style={{ position: 'relative', display: 'flex' }}>
        <input
          id={id}
          name={id}
          type={inputType}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          maxLength={maxLength}
          inputMode={inputMode}
          disabled={disabled}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={messageId}
          className={`auth-input${error ? ' auth-input--error' : ''}`}
          style={{
            width: '100%',
            padding: '0.7rem 1rem',
            paddingRight: isPassword ? '2.75rem' : '1rem',
            borderRadius: '0.5rem',
            border: `1px solid ${error ? '#ef4444' : isDark ? '#334155' : '#cbd5e1'}`,
            backgroundColor: isDark ? '#0f172a' : '#f8fafc',
            color: isDark ? '#e2e8f0' : '#0f172a',
            fontSize: '0.95rem',
            fontFamily: 'inherit',
            boxSizing: 'border-box',
          }}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setRevealed(r => !r)}
            aria-label={revealed ? t('auth.hidePassword') : t('auth.showPassword')}
            aria-pressed={revealed}
            title={revealed ? t('auth.hidePassword') : t('auth.showPassword')}
            className="auth-eye"
            style={{
              position: 'absolute',
              top: '50%',
              right: '0.4rem',
              transform: 'translateY(-50%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '2rem',
              height: '2rem',
              padding: 0,
              border: 'none',
              borderRadius: '0.375rem',
              background: 'transparent',
              color: isDark ? '#94a3b8' : '#64748b',
              cursor: 'pointer',
            }}
          >
            {revealed ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        )}
      </div>

      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          style={{ margin: '0.35rem 0 0', fontSize: '0.78rem', color: isDark ? '#f87171' : '#dc2626', lineHeight: 1.35 }}
        >
          {error}
        </p>
      ) : hint ? (
        <p
          id={`${id}-hint`}
          style={{ margin: '0.35rem 0 0', fontSize: '0.75rem', color: '#64748b', lineHeight: 1.35 }}
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function EyeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-7 0-11-7-11-7a20.3 20.3 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c7 0 11 7 11 7a20.3 20.3 0 0 1-2.16 3.19" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
      <path d="M1 1l22 22" />
    </svg>
  );
}
