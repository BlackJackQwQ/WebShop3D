import { selectFeatured } from '../../data/catalog';
import { useLanguage } from '../../i18n/LanguageContext';
import ProductGrid from '../products/ProductGrid';
import SectionHeader from './SectionHeader';
import SectionState from './SectionState';

export default function FeaturedProducts({ products, loading }) {
  const { t } = useLanguage();
  const featured = selectFeatured(products, 6);

  return (
    <section className="home-section" aria-label={t('featured.aria')}>
      <SectionHeader
        eyebrow={t('featured.eyebrow')}
        title={t('featured.title')}
        subtitle={t('featured.subtitle')}
        action={{ to: '/catalog', label: t('featured.action') }}
      />

      {loading ? (
        <SectionState variant="loading" count={6} />
      ) : featured.length > 0 ? (
        <ProductGrid products={featured} />
      ) : (
        <SectionState variant="empty" message={t('featured.empty')} />
      )}
    </section>
  );
}
