import { selectNewArrivals } from '../../data/catalog';
import ProductRail from '../products/ProductRail';
import SectionHeader from './SectionHeader';
import SectionState from './SectionState';

export default function NewArrivalRail({ products, loading }) {
  const arrivals = selectNewArrivals(products, 8);

  return (
    <section className="home-section" aria-label="New arrivals">
      <SectionHeader
        eyebrow="Just landed"
        title="New arrivals"
        subtitle="The latest products added to the store."
        action={{ to: '/catalog?sort=newest', label: 'See what is new' }}
      />

      {loading ? (
        <SectionState variant="loading" count={6} />
      ) : arrivals.length > 0 ? (
        <ProductRail products={arrivals} />
      ) : (
        <SectionState variant="empty" message="New arrivals will show up here." />
      )}
    </section>
  );
}
