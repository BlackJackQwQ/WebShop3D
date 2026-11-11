import { useTheme } from '../../theme/ThemeContext';

const ITEMS = [
  { icon: '🚚', title: 'Free shipping', text: 'On orders over $50' },
  { icon: '↩️', title: '30-day returns', text: 'No questions asked' },
  { icon: '🔒', title: 'Secure checkout', text: 'Encrypted payments' },
  { icon: '💬', title: 'Real support', text: 'Mon–Fri, 9am–5pm' },
];

export default function ValuePropsStrip() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';

  return (
    <section className="home-section" aria-label="Store benefits">
      <div className="value-strip">
        {ITEMS.map(item => (
          <div key={item.title} className="value-item" style={{ borderColor: border }}>
            <span className="value-item__icon" aria-hidden="true">{item.icon}</span>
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
