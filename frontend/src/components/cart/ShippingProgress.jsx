import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { formatPrice } from '../../data/catalog';
import { FREE_SHIPPING_THRESHOLD } from '../../orders/pricing';
import { TruckIcon } from '../icons/FlatIcons';

export default function ShippingProgress({ subtotal }) {
  const { theme } = useTheme();
  const { language } = useLanguage();
  const isDark = theme === 'dark';

  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - Number(subtotal || 0));
  const pct = Math.min(100, Math.round((Number(subtotal || 0) / FREE_SHIPPING_THRESHOLD) * 100));
  const unlocked = remaining <= 0;

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const trackBg = 'var(--surface-3)';
  const border = 'var(--border)';
  const fill = unlocked ? 'var(--success)' : ('var(--accent)');

  return (
    <div
      style={{
        padding: '0.75rem 0.9rem',
        border: `1px solid ${border}`,
        borderRadius: '0.45rem',
        backgroundColor: 'var(--bg)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.45rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.82rem', color: unlocked ? fill : fg }}>
        <TruckIcon size={16} />
        {unlocked ? (
          <strong>{language === 'vi' ? 'Bạn đã được miễn phí vận chuyển!' : 'Free shipping unlocked!'}</strong>
        ) : (
          <span style={{ color: muted }}>
            {language === 'vi' ? 'Mua thêm ' : 'Add '}
            <strong style={{ color: fg }}>{formatPrice(remaining, language)}</strong>
            {language === 'vi' ? ' để được miễn phí vận chuyển' : ' more for free shipping'}
          </span>
        )}
      </div>

      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        style={{
          width: '100%',
          height: '6px',
          borderRadius: '9999px',
          backgroundColor: trackBg,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${pct}%`,
            height: '100%',
            backgroundColor: fill,
            transition: 'width 0.5s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />
      </div>
    </div>
  );
}
