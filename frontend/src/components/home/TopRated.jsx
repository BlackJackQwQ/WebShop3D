import { Link } from 'react-router-dom';
import { useLanguage } from '../../i18n/LanguageContext';
import { useCategories } from '../../categories/CategoryContext';
import { formatPrice } from '../../data/catalog';
import { recordView } from '../../hooks/useRecentlyViewed';
import useProductQuery from '../../hooks/useProductQuery';
import { StarIcon } from '../icons/FlatIcons';
import SectionHeader from './SectionHeader';

export default function TopRated() {
  const { t, language } = useLanguage();
  const { label: categoryLabel } = useCategories();
  const { products } = useProductQuery({ sort: 'rating', limit: 8 });

  const topRated = products
    .filter(product => (product.rating || 0) > 0)
    .slice(0, 5);

  if (topRated.length === 0) return null;

  return (
    <section className="home-section" aria-label={t('topRated.aria')}>
      <SectionHeader
        eyebrow={t('topRated.eyebrow')}
        title={t('topRated.title')}
        subtitle={t('topRated.subtitle')}
        action={{ to: '/catalog', label: t('topRated.action') }}
      />

      <ol className="top-rated-list">
        {topRated.map((product, index) => (
          <li key={product.id}>
            <Link
              to={`/product/${product.id}`}
              className="top-rated-row"
              onClick={() => recordView(product.id)}
              aria-label={t('product.viewAria', { name: product.name })}
            >
              <span className="top-rated-row__rank">#{index + 1}</span>
              <span className="top-rated-row__name">{product.name}</span>
              <span className="top-rated-row__category">{categoryLabel(product.category)}</span>
              <span className="top-rated-row__rating">
                <span className="top-rated-row__star" aria-hidden="true"><StarIcon size={11} /></span>
                {Number(product.rating || 0).toFixed(1)} · {product.reviewCount || 0} {t('product.reviews')}
              </span>
              <strong className="top-rated-row__price">{formatPrice(product.price, language)}</strong>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
