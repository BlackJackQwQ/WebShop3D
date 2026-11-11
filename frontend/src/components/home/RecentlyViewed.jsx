import { selectByIds } from '../../data/catalog';
import useRecentlyViewed from '../../hooks/useRecentlyViewed';
import ProductRail from '../products/ProductRail';
import SectionHeader from './SectionHeader';

export default function RecentlyViewed({ products }) {
  const ids = useRecentlyViewed();
  const items = selectByIds(products, ids);

  if (items.length === 0) return null;

  return (
    <section className="home-section" aria-label="Recently viewed">
      <SectionHeader
        eyebrow="Continue browsing"
        title="Recently viewed"
        subtitle="Pick up where you left off."
        action={{ to: '/catalog', label: 'Browse more' }}
      />
      <ProductRail products={items} />
    </section>
  );
}
