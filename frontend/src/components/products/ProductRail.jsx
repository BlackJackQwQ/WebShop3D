import { useCallback, useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import ProductCard from './ProductCard';
import { ChevronLeftIcon, ChevronRightIcon } from '../icons/FlatIcons';

export default function ProductRail({ products, ranked = false }) {
  const { t } = useLanguage();
  const trackRef = useRef(null);
  const [canScroll, setCanScroll] = useState({ left: false, right: false });

  const updateScrollState = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    setCanScroll({
      left: track.scrollLeft > 4,
      right: max - track.scrollLeft > 4,
    });
  }, []);

  useEffect(() => {
    updateScrollState();

    const track = trackRef.current;
    if (!track) return undefined;

    track.addEventListener('scroll', updateScrollState, { passive: true });
    window.addEventListener('resize', updateScrollState);

    const observer = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(updateScrollState)
      : null;
    observer?.observe(track);

    return () => {
      track.removeEventListener('scroll', updateScrollState);
      window.removeEventListener('resize', updateScrollState);
      observer?.disconnect();
    };
  }, [updateScrollState, products.length]);

  const scrollBy = (direction) => {
    trackRef.current?.scrollBy({ left: direction * 360, behavior: 'smooth' });
  };

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      scrollBy(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      scrollBy(-1);
    }
  };

  return (
    <div className="product-rail">
      {canScroll.left && (
        <button
          type="button"
          className="rail-arrow rail-arrow--left"
          onClick={() => scrollBy(-1)}
          aria-label={t('product.scrollLeft')}
        >
          <ChevronLeftIcon size={18} />
        </button>
      )}

      <div
        className="product-rail-track"
        ref={trackRef}
        tabIndex={0}
        role="region"
        aria-label={t('product.railAria')}
        onKeyDown={handleKeyDown}
      >
        {products.map((product, index) => (
          <ProductCard key={product.id} product={product} rank={ranked ? index + 1 : undefined} />
        ))}
      </div>

      {canScroll.right && (
        <button
          type="button"
          className="rail-arrow rail-arrow--right"
          onClick={() => scrollBy(1)}
          aria-label={t('product.scrollRight')}
        >
          <ChevronRightIcon size={18} />
        </button>
      )}
    </div>
  );
}
