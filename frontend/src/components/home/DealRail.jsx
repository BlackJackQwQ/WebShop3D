import { selectDeals } from '../../data/catalog';
import { useLanguage } from '../../i18n/LanguageContext';
import ProductRail from '../products/ProductRail';
import SectionHeader from './SectionHeader';
import SectionState from './SectionState';

export default function DealRail({ products, loading }) {
  const { t } = useLanguage();
  const deals = selectDeals(products, 8);

  if (!loading && deals.length === 0) return null;

  return (
    <section className="home-section" aria-label={t('deals.aria')}>
      <SectionHeader
        eyebrow={t('deals.eyebrow')}
        title={t('deals.title')}
        subtitle={t('deals.subtitle')}
        action={{ to: '/catalog?sort=deals', label: t('deals.action') }}
      />

      {loading ? (
        <SectionState variant="loading" count={6} />
      ) : (
        <ProductRail products={deals} />
      )}
    </section>
  );
}
