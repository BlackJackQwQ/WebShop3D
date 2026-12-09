import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { TruckIcon, RotateCcwIcon, ShieldCheckIcon, MessageSquareIcon } from '../icons/FlatIcons';

export default function ValuePropsStrip() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';

  const items = [
    { icon: <TruckIcon />, title: t('valueProps.shipping.title'), text: t('valueProps.shipping.text') },
    { icon: <RotateCcwIcon />, title: t('valueProps.returns.title'), text: t('valueProps.returns.text') },
    { icon: <ShieldCheckIcon />, title: t('valueProps.checkout.title'), text: t('valueProps.checkout.text') },
    { icon: <MessageSquareIcon />, title: t('valueProps.support.title'), text: t('valueProps.support.text') },
  ];

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';
  const iconBg = isDark ? '#1e293b' : '#f1f5f9';
  const accent = isDark ? '#38bdf8' : '#0ea5e9';

  return (
    <section className="home-section" aria-label={t('valueProps.aria')}>
      <div className="value-strip">
        {items.map(item => (
          <div key={item.title} className="value-item" style={{ borderColor: border }}>
            <span className="value-item__icon" aria-hidden="true" style={{ backgroundColor: iconBg, color: accent }}>
              {item.icon}
            </span>
            <div>
              <strong style={{ color: fg }}>{item.title}</strong>
              <p style={{ color: muted }}>{item.text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
