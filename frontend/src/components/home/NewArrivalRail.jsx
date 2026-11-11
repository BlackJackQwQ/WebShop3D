import { selectNewArrivals } from '../../data/catalog';
import { useLanguage } from '../../i18n/LanguageContext';
import ProductRail from '../products/ProductRail';
import SectionHeader from './SectionHeader';
import SectionState from './SectionState';

export default function NewArrivalRail({ products, loading }) {
  const { t } = useLanguage();
  const arrivals = selectNewArrivals(products, 8);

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
