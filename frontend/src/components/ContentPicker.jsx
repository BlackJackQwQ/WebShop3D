import { useState, useEffect, useRef } from 'react';
import { useTheme } from '../theme/ThemeContext';

export default function ContentPicker() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const slides = [
    [
      { name: 'Template 1', label: 'UI Kit' }, { name: 'Template 2', label: 'Dark Mode' },
      { name: 'Template 3', label: 'Grid' }, { name: 'Template 4', label: 'Cards' },
      { name: 'Template 5', label: 'List' }, { name: 'Template 6', label: 'Hero' },
      { name: 'Template 7', label: 'Dashboard' }, { name: 'Template 8', label: 'Profile' },
    ],
    [
      { name: 'Catalog 9', label: '3D Tools' }, { name: 'Catalog 10', label: 'Assets' },
      { name: 'Catalog 11', label: 'UI' }, { name: 'Catalog 12', label: 'Components' },
      { name: 'Catalog 13', label: 'Icons' }, { name: 'Catalog 14', label: 'Fonts' },
      { name: 'Catalog 15', label: 'Templates' }, { name: 'Catalog 16', label: 'Plugins' },
    ],
  ];

  const [currentSlide, setCurrentSlide] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const intervalRef = useRef(null);

  useEffect(() => {
    intervalRef.current && clearInterval(intervalRef.current);
    if (!isHovered) {
      intervalRef.current = setInterval(() => {
        setCurrentSlide(i => (i + 1) % slides.length);
      }, 3500);
    }
    return () => intervalRef.current && clearInterval(intervalRef.current);
  }, [isHovered, slides.length]);

  const prevSlide = () => setCurrentSlide(i => (i - 1 + slides.length) % slides.length);
  const nextSlide = () => setCurrentSlide(i => (i + 1) % slides.length);
  const goToSlide = (index) => {
    setCurrentSlide(index);
    intervalRef.current && clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => setCurrentSlide(i => (i + 1) % slides.length), 3500);
  };

  const cardStyle = (i) => ({
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    padding: '1.25rem 0.75rem',
    borderRadius: '1rem',
    minHeight: '140px',
    border: '1px solid',
    borderColor: isDark ? '#334155' : '#e2e8f0',
    background: isDark ? 'linear-gradient(145deg, #1e293b 0%, #0f172a 100%)' : 'linear-gradient(145deg, #f8fafc 0%, #f1f5f9 100%)',
    color: isDark ? '#e2e8f0' : '#0f172a',
    textAlign: 'center',
    transition: 'transform 0.2s, box-shadow 0.2s, border-color 0.2s',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    cursor: 'pointer',
  });

  const arrowStyle = (left) => ({
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    [left ? 'left' : 'right']: '0.75rem',
    width: '2.5rem',
    height: '2.5rem',
    borderRadius: '50%',
    border: '1px solid rgba(255,255,255,0.15)',
    background: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)',
    color: isDark ? '#e2e8f0' : '#334155',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
    fontWeight: 700,
    fontSize: '1rem',
    backdropFilter: 'blur(3px)',
    transition: 'background 0.2s',
  });

  return (
    <section
      aria-label="Content Picker"
      className="section-pad"
      style={{ padding: '3rem 0', position: 'relative', overflow: 'hidden' }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
        <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 700, color: isDark ? '#e2e8f0' : '#0f172a', letterSpacing: '-0.02em' }}>
          Catalog Pick
        </h2>
        <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem', color: isDark ? '#94a3b8' : '#64748b' }}>
          Browse templates and catalog sections
        </p>
      </div>

      <div style={{ position: 'relative', padding: '0 3rem' }}>
        {/* Left arrow */}
        <button
          className="picker-arrow"
          style={arrowStyle(true)}
          onClick={prevSlide}
          aria-label="Previous slide"
        >←</button>

        {/* Grid */}
        <div className="catalog-grid" style={{ padding: '0', gap: '1rem' }}>
          {slides[currentSlide].map((item, i) => (
            <button
              key={i}
              style={cardStyle(i)}
              aria-label={item.name}
              onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-4px)'; e.currentTarget.style.boxShadow = '0 8px 24px -6px rgba(0,0,0,0.12)'; }}
              onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.05)'; }}
            >
              <div style={{
                width: '3.5rem', height: '3.5rem',
                borderRadius: '0.75rem',
                background: isDark ? 'linear-gradient(135deg, #3b82f6, #8b5cf6)' : 'linear-gradient(135deg, #6366f1, #a855f7)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.25rem', fontWeight: 700, color: '#fff',
                boxShadow: '0 4px 12px rgba(99,102,241,0.35)',
                marginBottom: '0.25rem',
              }}>
                {String(i + 1)}
              </div>
              <span style={{ fontWeight: 600, fontSize: '0.95rem', color: isDark ? '#f1f5f9' : '#0f172a', lineHeight: 1.3 }}>{item.name}</span>
              <span style={{ fontSize: '0.75rem', color: isDark ? '#94a3b8' : '#64748b', fontWeight: 500 }}>{item.label}</span>
            </button>
          ))}
        </div>

        {/* Right arrow */}
        <button
          className="picker-arrow"
          style={arrowStyle(false)}
          onClick={nextSlide}
          aria-label="Next slide"
        >→</button>
      </div>

      {/* Dots */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '2rem' }}>
        {slides.map((_, i) => (
          <button
            key={i}
            onClick={() => goToSlide(i)}
            aria-label={`Go to slide ${i + 1}`}
            style={{
              width: '0.65rem',
              height: '0.65rem',
              borderRadius: '50%',
              border: 'none',
              background: i === currentSlide ? (isDark ? '#3b82f6' : '#6366f1') : (isDark ? '#334155' : '#e2e8f0'),
              cursor: 'pointer',
              transition: 'background 0.2s',
            }}
          />
        ))}
      </div>
    </section>
  );
}
