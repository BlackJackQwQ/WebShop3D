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

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const trackBg = isDark ? '#0f172a' : '#e2e8f0';
  const border = isDark ? '#334155' : '#e2e8f0';
  const fill = unlocked ? '#16a34a' : (isDark ? '#38bdf8' : '#0ea5e9');

  return (
    <div
      style={{
        padding: '0.75rem 0.9rem',
        border: `1px solid ${border}`,
        borderRadius: '0.45rem',
        backgroundColor: isDark ? '#0f172a' : '#f8fafc',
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
            transition: 'width 0.25s ease',
          }}
        />
      </div>
    </div>
  );
}
