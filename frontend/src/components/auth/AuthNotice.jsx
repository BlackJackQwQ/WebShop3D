import { useTheme } from '../../theme/ThemeContext';

const PALETTES = {
  info: {
    border: 'var(--link)',
    background: 'rgba(59, 130, 246, 0.12)',
    light: 'var(--link)',
    dark: 'var(--link)',
  },
  success: {
    border: 'var(--success)',
    background: 'rgba(34, 197, 94, 0.12)',
    light: 'var(--success)',
    dark: 'var(--success)',
  },
  error: {
    border: 'var(--danger)',
    background: 'rgba(239, 68, 68, 0.12)',
    light: 'var(--danger)',
    dark: 'var(--danger-border)',
  },
};

export default function AuthNotice({ type = 'info', children }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const palette = PALETTES[type] || PALETTES.info;

  return (
    <div
      className="auth-notice"
      role={type === 'error' ? 'alert' : 'status'}
      aria-live="polite"
      style={{
        margin: '0 0 1rem',
        padding: '0.7rem 0.85rem',
        borderRadius: '0.5rem',
        borderLeft: `3px solid ${palette.border}`,
        background: palette.background,
        color: isDark ? palette.dark : palette.light,
        fontSize: '0.82rem',
        lineHeight: 1.45,
      }}
    >
      {children}
    </div>
  );
}
