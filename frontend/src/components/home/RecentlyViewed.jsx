import { selectByIds } from '../../data/catalog';
import { useLanguage } from '../../i18n/LanguageContext';
import useRecentlyViewed from '../../hooks/useRecentlyViewed';
import ProductRail from '../products/ProductRail';
import SectionHeader from './SectionHeader';

export default function RecentlyViewed({ products }) {
  const { t } = useLanguage();
  const ids = useRecentlyViewed();
  const items = selectByIds(products, ids);

  if (items.length === 0) return null;

  return (
    <section className="home-section" aria-label={t('recentlyViewed.aria')}>
      <SectionHeader
        eyebrow={t('recentlyViewed.eyebrow')}
        title={t('recentlyViewed.title')}
        subtitle={t('recentlyViewed.subtitle')}
        action={{ to: '/catalog', label: t('recentlyViewed.action') }}
      />
      <ProductRail products={items} />
    </section>
  );
}
