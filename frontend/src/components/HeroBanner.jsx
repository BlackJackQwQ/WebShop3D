import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { banners } from '../data/banners';
import { ChevronLeftIcon, ChevronRightIcon, PlayIcon, PauseIcon } from './icons/FlatIcons';

const AUTOPLAY_MS = 5000;
const SWIPE_THRESHOLD = 40;

export default function HeroBanner() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === 'dark';

  const [currentSlide, setCurrentSlide] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const touchStartX = useRef(null);

  const total = banners.length;
  const nextIndex = (currentSlide + 1) % total;

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener?.('change', sync);
    return () => query.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    const sync = () => setPageVisible(document.visibilityState !== 'hidden');
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  useEffect(() => {
    if (paused || isHovered || reducedMotion || !pageVisible) return undefined;
    const id = setInterval(() => {
      setCurrentSlide(value => (value + 1) % total);
    }, AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [paused, isHovered, reducedMotion, pageVisible, total]);

  const prevSlide = () => setCurrentSlide(value => (value - 1 + total) % total);
  const nextSlide = () => setCurrentSlide(value => (value + 1) % total);
  const goToSlide = (index) => setCurrentSlide(index);

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      prevSlide();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      nextSlide();
    }
  };

  const handleTouchStart = (event) => {
    touchStartX.current = event.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (event) => {
    const start = touchStartX.current;
    touchStartX.current = null;
    if (start == null) return;

    const end = event.changedTouches[0]?.clientX ?? start;
    if (Math.abs(end - start) < SWIPE_THRESHOLD) return;

    if (end < start) nextSlide();
    else prevSlide();
  };

  return (
    <section
      className="hero-slide-wrapper"
      role="region"
      aria-roledescription="carousel"
      aria-label={t('hero.aria')}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: '8px',
        width: 'calc(100% - 2rem)',
        maxWidth: '1200px',
        margin: '1rem auto 0',
        minHeight: '360px',
        border: '1px solid var(--border)',
        backgroundColor: '#1e293b',
      }}
    >
      <span className="sr-only" aria-live="polite">
        {t('hero.slideLabel', { current: currentSlide + 1, total })}
      </span>

      {banners.map((slide, i) => {
        const copy = t(slide.copy);
        const active = i === currentSlide;
        const shouldLoadImage = i === currentSlide || i === nextIndex;
        const TitleTag = active ? 'h1' : 'p';

        return (
          <Link
            key={slide.id}
            to={slide.url}
            className="hero-slide"
            role="group"
            aria-roledescription="slide"
            aria-label={t('hero.slideLabel', { current: i + 1, total })}
            aria-hidden={!active}
            tabIndex={active ? 0 : -1}
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'flex-start',
              textAlign: 'left',
              padding: '2rem',
              textDecoration: 'none',
              color: 'inherit',
              opacity: active ? 1 : 0,
              transition: reducedMotion ? 'none' : 'opacity 0.5s ease',
              backgroundImage: shouldLoadImage
                ? `linear-gradient(90deg, rgba(15,23,42,0.72) 0%, rgba(15,23,42,0.35) 55%, rgba(15,23,42,0.15) 100%), url(${slide.img})`
                : 'linear-gradient(135deg, #1e293b, #334155)',
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
              pointerEvents: active ? 'auto' : 'none',
              zIndex: active ? 2 : 0,
            }}
          >
            <div className="hero-slide__content" style={{ maxWidth: '560px', paddingBottom: '1.5rem' }}>
              {copy.eyebrow && (
                <p style={{ margin: '0 0 0.5rem', color: 'rgba(255,255,255,0.8)', fontFamily: 'var(--font-mono)', fontSize: '0.74rem', fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                  {copy.eyebrow}
                  <span style={{ opacity: 0.65 }}>
                    {' — '}
                    {String(i + 1).padStart(2, '0')}/{String(total).padStart(2, '0')}
                  </span>
                </p>
              )}
              <TitleTag
                style={{
                  margin: '0 0 0.5rem',
                  fontSize: 'clamp(1.75rem, 4vw, 2.75rem)',
                  fontWeight: 700,
                  color: '#fff',
                  letterSpacing: '-0.02em',
                  lineHeight: 1.2,
                  maxWidth: '720px',
                }}
              >
                {copy.title}
              </TitleTag>
              <p style={{ margin: 0, color: 'rgba(255,255,255,0.88)', maxWidth: '480px', fontSize: '0.98rem', lineHeight: 1.6 }}>
                {copy.desc}
              </p>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  marginTop: '1rem',
                  minHeight: '40px',
                  padding: '0 1rem',
                  borderRadius: '6px',
                  backgroundColor: 'var(--accent)',
                  color: 'var(--on-accent)',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                }}
              >
                {copy.cta || t('hero.shopNow')}
              </span>
            </div>
          </Link>
        );
      })}

      {/* Arrows inside */}
      <button
        type="button"
        className="hero-arrow"
        onClick={prevSlide}
        aria-label={t('hero.prev')}
        style={{
          position: 'absolute',
          top: '50%',
          left: '1rem',
          transform: 'translateY(-50%)',
          width: '2.5rem',
          height: '2.5rem',
          borderRadius: '0.5rem',
          border: '1px solid rgba(255,255,255,0.2)',
          background: 'rgba(15,23,42,0.55)',
          color: '#fff',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 5,
          backdropFilter: 'blur(4px)',
        }}
      >
        <ChevronLeftIcon size={20} />
      </button>
      <button
        type="button"
        className="hero-arrow"
        onClick={nextSlide}
        aria-label={t('hero.next')}
        style={{
          position: 'absolute',
          top: '50%',
          right: '1rem',
          transform: 'translateY(-50%)',
          width: '2.5rem',
          height: '2.5rem',
          borderRadius: '0.5rem',
          border: '1px solid rgba(255,255,255,0.2)',
          background: 'rgba(15,23,42,0.55)',
          color: '#fff',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 5,
          backdropFilter: 'blur(4px)',
        }}
      >
        <ChevronRightIcon size={20} />
      </button>

      {/* Pause / play */}
      <button
        type="button"
        className="hero-pause"
        onClick={() => setPaused(value => !value)}
        aria-label={t(paused ? 'hero.play' : 'hero.pause')}
        style={{
          position: 'absolute',
          right: '1rem',
          bottom: '1rem',
          width: '2rem',
          height: '2rem',
          borderRadius: '0.4rem',
          border: '1px solid rgba(255,255,255,0.2)',
          background: 'rgba(15,23,42,0.55)',
          color: '#fff',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 6,
          backdropFilter: 'blur(4px)',
        }}
      >
        {paused ? <PlayIcon size={13} /> : <PauseIcon size={13} />}
      </button>

      {/* Pill pagination */}
      <div
        className="hero-dots"
        style={{
          position: 'absolute',
          bottom: '1.15rem',
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.4rem',
          zIndex: 5,
        }}
      >
        {banners.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => goToSlide(i)}
            aria-label={t('hero.goTo', { number: i + 1 })}
            aria-current={i === currentSlide ? 'true' : undefined}
            style={{
              width: i === currentSlide ? '1.4rem' : '0.45rem',
              height: '0.45rem',
              padding: 0,
              borderRadius: '9999px',
              border: 'none',
              background: i === currentSlide ? '#ffffff' : 'rgba(255,255,255,0.45)',
              cursor: 'pointer',
              transition: reducedMotion ? 'none' : 'width 0.2s ease, background 0.2s ease',
            }}
          />
        ))}
      </div>

      {/* Autoplay progress */}
      <div className="hero-progress" aria-hidden="true">
        <span
          key={`${currentSlide}-${paused}-${isHovered}-${reducedMotion}-${pageVisible}`}
          className="hero-progress__bar"
          style={{
            animationDuration: `${AUTOPLAY_MS}ms`,
            animationPlayState: paused || isHovered || reducedMotion || !pageVisible ? 'paused' : 'running',
          }}
        />
      </div>
    </section>
  );
}
