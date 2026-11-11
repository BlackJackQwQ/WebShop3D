import { selectFeatured } from '../../data/catalog';
import ProductGrid from '../products/ProductGrid';
import SectionHeader from './SectionHeader';
import SectionState from './SectionState';

export default function FeaturedProducts({ products, loading }) {
  const featured = selectFeatured(products, 6);

  return (
    <section className="home-section" aria-label="Featured products">
      <SectionHeader
        eyebrow="Curated"
        title="Featured picks"
        subtitle="Hand-picked gear that works well together."
        action={{ to: '/catalog', label: 'See the catalog' }}
      />

      {loading ? (
        <SectionState variant="loading" count={6} />
      ) : featured.length > 0 ? (
        <ProductGrid products={featured} />
      ) : (
        <SectionState variant="empty" message="Featured products will appear here soon." />
      )}
    </section>
  );
}
