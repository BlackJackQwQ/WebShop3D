import { useRef } from 'react';
import ProductCard from './ProductCard';

export default function ProductRail({ products, ranked = false }) {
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
        aria-label="Scroll products left"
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
        aria-label="Scroll products right"
      >
        →
      </button>
    </div>
  );
}
