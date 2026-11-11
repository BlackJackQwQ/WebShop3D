import { selectDeals } from '../../data/catalog';
import ProductRail from '../products/ProductRail';
import SectionHeader from './SectionHeader';
import SectionState from './SectionState';

export default function DealRail({ products, loading }) {
  const deals = selectDeals(products, 8);

  if (!loading && deals.length === 0) return null;

  return (
    <section className="home-section" aria-label="Deals">
      <SectionHeader
        eyebrow="Limited time"
        title="Deals of the week"
        subtitle="Discounted gear while stock lasts."
        action={{ to: '/catalog?sort=deals', label: 'All deals' }}
      />

      {loading ? (
        <SectionState variant="loading" count={6} />
      ) : (
        <ProductRail products={deals} />
      )}
    </section>
  );
}
