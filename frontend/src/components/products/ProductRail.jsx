import { useRef } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import ProductCard from './ProductCard';

export default function ProductRail({ products, ranked = false }) {
  const { t } = useLanguage();
  const trackRef = useRef(null);

  const scrollBy = (direction) => {
    trackRef.current?.scrollBy({ left: direction * 360, behavior: 'smooth' });
  };

  return (
    <div className="product-rail">
      <button
        type="button"
        className="rail-arrow rail-arrow--left"
        onClick={() => scrollBy(-1)}
        aria-label={t('product.scrollLeft')}
      >
        ←
      </button>

      <div className="product-rail-track" ref={trackRef}>
        {products.map((product, index) => (
          <ProductCard key={product.id} product={product} rank={ranked ? index + 1 : undefined} />
        ))}
      </div>

      <button
        type="button"
        className="rail-arrow rail-arrow--right"
        onClick={() => scrollBy(1)}
        aria-label={t('product.scrollRight')}
      >
        →
      </button>
    </div>
  );
}
