import { useTheme } from '../theme/ThemeContext';

export default function LoopSection({ title, products }) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  // Duplicate items for seamless loop scroll
  const loopItems = [...products, ...products, ...products];

  return (
    <section aria-label={title} className="section-pad" style={{ paddingTop: '2.5rem', paddingBottom: '2.5rem', overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', padding: '0 0.5rem' }}>
        <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 700, color: isDark ? '#e2e8f0' : '#0f172a', letterSpacing: '-0.02em' }}>
          {title}
        </h2>
        <span style={{ fontSize: '0.75rem', color: isDark ? '#64748b' : '#94a3b8', fontWeight: 500 }}>
          Auto-scroll
        </span>
      </div>

      <div style={{ overflow: 'hidden', position: 'relative', padding: '0.25rem 0' }}>
        <div className="loop-scroll" style={{
          display: 'flex',
          gap: '0.75rem',
          animation: 'loopSlide 30s linear infinite',
          width: 'max-content',
        }}>
          {loopItems.map((p, i) => (
            <div
              key={`${p.id}-${i}`}
              style={{
                flexShrink: 0,
                width: '10rem',
                padding: '0.875rem',
                borderRadius: '1rem',
                backgroundColor: isDark ? '#1e293b' : '#ffffff',
                border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`,
                color: isDark ? '#e2e8f0' : '#0f172a',
                boxShadow: '0 4px 16px -4px rgba(0,0,0,0.08)',
                textAlign: 'center',
                transition: 'transform 0.2s ease',
              }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-4px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
            >
              <img src={p.img} alt={p.name} style={{ width: '100%', height: '70px', objectFit: 'contain', borderRadius: '0.5rem', marginBottom: '0.5rem' }} />
              <span style={{ display: 'block', fontWeight: 600, fontSize: '0.85rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
              <span style={{ display: 'block', color: isDark ? '#94a3b8' : '#64748b', fontSize: '0.8rem', fontWeight: 600 }}>{p.price}</span>
            </div>
          ))}
        </div>
      </div>

      <style>{`
        @keyframes loopSlide {
          0% { transform: translateX(0); }
          100% { transform: translateX(-33.333%); }
        }
      `}</style>
    </section>
  );
}
