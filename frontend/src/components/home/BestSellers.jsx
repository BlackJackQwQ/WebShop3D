import { selectBestSellers } from '../../data/catalog';
import ProductGrid from '../products/ProductGrid';
import SectionHeader from './SectionHeader';
import SectionState from './SectionState';

export default function BestSellers({ products, loading }) {
  const bestSellers = selectBestSellers(products, 6);

  return (
    <section className="home-section" aria-label="Best sellers">
      <SectionHeader
        eyebrow="Most popular"
        title="Best sellers"
        subtitle="What other shoppers are buying right now."
        action={{ to: '/catalog?sort=best', label: 'View best sellers' }}
      />

      {loading ? (
        <SectionState variant="loading" count={6} />
      ) : bestSellers.length > 0 ? (
        <ProductGrid products={bestSellers} ranked />
      ) : (
        <SectionState variant="empty" message="Best sellers will appear here." />
      )}
    </section>
  );
}
