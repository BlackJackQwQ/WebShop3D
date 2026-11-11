import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { banners } from '../data/banners';

export default function HeroBanner() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      if (!isHovered) setCurrentSlide(i => (i + 1) % banners.length);
    }, 5000);
    return () => clearInterval(id);
  }, [isHovered]);

  const prevSlide = () => setCurrentSlide(i => (i - 1 + banners.length) % banners.length);
  const nextSlide = () => setCurrentSlide(i => (i + 1) % banners.length);
  const goToSlide = (index) => setCurrentSlide(index);

  return (
    <section
      className="hero-slide-wrapper"
      aria-label={t('hero.aria')}
      style={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: '0.75rem',
        width: 'calc(100% - 2rem)',
        maxWidth: '1200px',
        margin: '2rem auto 0',
        minHeight: '280px',
        backgroundColor: isDark ? '#0f172a' : '#f8fafc',
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {banners.map((slide, i) => {
        const copy = t(slide.copy);

        return (
          <Link
            key={slide.id}
            to={slide.url}
            className="hero-slide"
            aria-hidden={i !== currentSlide}
            tabIndex={i === currentSlide ? 0 : -1}
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              padding: '3rem 2rem',
              textDecoration: 'none',
              color: 'inherit',
              opacity: i === currentSlide ? 1 : 0,
              transition: 'opacity 0.7s ease-in-out',
              backgroundImage: `linear-gradient(135deg, rgba(15,23,42,0.45), rgba(30,41,59,0.6)), url(${slide.img})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center 30%',
              backgroundRepeat: 'no-repeat',
              pointerEvents: i === currentSlide ? 'auto' : 'none',
              zIndex: i === currentSlide ? 2 : 0,
            }}
          >
            {copy.eyebrow && (
              <span
                style={{
                  display: 'inline-block',
                  marginBottom: '0.75rem',
                  padding: '0.25rem 0.7rem',
                  borderRadius: '9999px',
                  border: '1px solid rgba(255,255,255,0.35)',
                  backgroundColor: 'rgba(255,255,255,0.12)',
                  color: '#fff',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  textShadow: '0 1px 6px rgba(0,0,0,0.35)',
                }}
              >
                {copy.eyebrow}
              </span>
            )}
            <h2
              style={{
                margin: '0 0 0.5rem',
                fontSize: 'clamp(2rem, 6vw, 3rem)',
                fontWeight: 800,
                color: '#fff',
                letterSpacing: '-0.04em',
                textShadow: '0 4px 30px rgba(0,0,0,0.5), 0 2px 10px rgba(0,0,0,0.3)',
                lineHeight: 1.2,
              }}
            >
              {copy.title}
            </h2>
            <p
              style={{
                margin: 0,
                color: 'rgba(255,255,255,0.95)',
                maxWidth: '540px',
                fontSize: '1.05rem',
                fontWeight: 400,
                textShadow: '0 2px 12px rgba(0,0,0,0.4)',
                lineHeight: 1.5,
              }}
            >
              {copy.desc}
            </p>
            <span
              style={{
                marginTop: '1.25rem',
                padding: '0.6rem 1.15rem',
                borderRadius: '0.5rem',
                backgroundColor: '#0ea5e9',
                color: '#ffffff',
                fontSize: '0.9rem',
                fontWeight: 600,
                boxShadow: '0 8px 20px -6px rgba(14,165,233,0.65)',
              }}
            >
              {copy.cta || t('hero.shopNow')}
            </span>
          </Link>
        );
      })}

      {/* Arrows inside */}
      <button
        className="hero-arrow"
        onClick={prevSlide}
        aria-label={t('hero.prev')}
        style={{
          position: 'absolute',
          top: '50%',
          left: '1rem',
          transform: 'translateY(-50%)',
          width: '2.75rem',
          height: '2.75rem',
          borderRadius: '50%',
          border: '1px solid rgba(255,255,255,0.2)',
          background: 'rgba(255,255,255,0.1)',
          color: '#fff',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 5,
          backdropFilter: 'blur(4px)',
          fontWeight: 700,
        }}
      >
        ←
      </button>
      <button
        className="hero-arrow"
        onClick={nextSlide}
        aria-label={t('hero.next')}
        style={{
          position: 'absolute',
          top: '50%',
          right: '1rem',
          transform: 'translateY(-50%)',
          width: '2.75rem',
          height: '2.75rem',
          borderRadius: '50%',
          border: '1px solid rgba(255,255,255,0.2)',
          background: 'rgba(255,255,255,0.1)',
          color: '#fff',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 5,
          backdropFilter: 'blur(4px)',
          fontWeight: 700,
        }}
      >
        →
      </button>

      {/* Dots */}
      <div
        className="hero-dots"
        style={{
          position: 'absolute',
          bottom: '1rem',
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          gap: '0.5rem',
          zIndex: 5,
        }}
      >
        {banners.map((_, i) => (
          <button
            key={i}
            onClick={() => goToSlide(i)}
            aria-label={t('hero.goTo', { number: i + 1 })}
            style={{
              width: '0.65rem',
              height: '0.65rem',
              borderRadius: '50%',
              border: 'none',
              background: i === currentSlide ? '#ffffff' : 'rgba(255,255,255,0.4)',
              cursor: 'pointer',
              transition: 'background 0.2s',
            }}
          />
        ))}
      </div>
    </section>
  );
}
