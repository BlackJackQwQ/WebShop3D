import { useLanguage } from '../../i18n/LanguageContext';
import useProductQuery from '../../hooks/useProductQuery';
import ProductRail from '../products/ProductRail';
import SectionHeader from './SectionHeader';
import SectionState from './SectionState';

export default function NewArrivalRail() {
  const { t } = useLanguage();
  const { products: arrivals, loading } = useProductQuery({ sort: 'newest', limit: 8 });

  return (
    <section className="home-section" aria-label={t('newArrivals.aria')}>
      <SectionHeader
        eyebrow={t('newArrivals.eyebrow')}
        title={t('newArrivals.title')}
        subtitle={t('newArrivals.subtitle')}
        action={{ to: '/catalog?sort=newest', label: t('newArrivals.action') }}
      />

      {loading ? (
        <SectionState variant="loading" count={6} />
      ) : arrivals.length > 0 ? (
        <ProductRail products={arrivals} />
      ) : (
        <SectionState variant="empty" message={t('newArrivals.empty')} />
      )}
    </section>
  );
}
