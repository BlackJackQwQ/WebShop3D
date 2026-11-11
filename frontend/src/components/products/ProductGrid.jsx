import ProductCard from './ProductCard';

export default function ProductGrid({ products, ranked = false, className = '' }) {
  return (
    <div className={`product-grid product-grid--flush ${className}`.trim()}>
      {products.map((product, index) => (
        <ProductCard key={product.id} product={product} rank={ranked ? index + 1 : undefined} />
      ))}
    </div>
  );
}
