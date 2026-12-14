import { useLanguage } from '../../i18n/LanguageContext';
import useProductQuery from '../../hooks/useProductQuery';
import ProductGrid from '../products/ProductGrid';
import SectionHeader from './SectionHeader';
import SectionState from './SectionState';

export default function BestSellers() {
  const { t } = useLanguage();
  const { products: bestSellers, loading } = useProductQuery({ sort: 'best', limit: 6 });

  return (
    <section className="home-section" aria-label={t('bestSellers.aria')}>
      <SectionHeader
        eyebrow={t('bestSellers.eyebrow')}
        title={t('bestSellers.title')}
        subtitle={t('bestSellers.subtitle')}
        action={{ to: '/catalog?sort=best', label: t('bestSellers.action') }}
      />

      {loading ? (
        <SectionState variant="loading" count={6} />
      ) : bestSellers.length > 0 ? (
        <ProductGrid products={bestSellers} ranked />
      ) : (
        <SectionState variant="empty" message={t('bestSellers.empty')} />
      )}
    </section>
  );
}
