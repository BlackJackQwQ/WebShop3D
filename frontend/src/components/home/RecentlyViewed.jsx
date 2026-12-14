import { useEffect, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import useRecentlyViewed, { clearRecentlyViewed } from '../../hooks/useRecentlyViewed';
import { productApi } from '../../api/client';
import { mapApiProduct } from '../../data/catalog';
import ProductRail from '../products/ProductRail';
import SectionHeader from './SectionHeader';

export default function RecentlyViewed() {
  const { t } = useLanguage();
  const ids = useRecentlyViewed();
  const [items, setItems] = useState([]);
  const idsKey = ids.join(',');

  useEffect(() => {
    if (!idsKey) {
      setItems([]);
      return undefined;
    }

    let cancelled = false;
    Promise.all(
      idsKey.split(',').map(async (id) => {
        try {
          const data = await productApi.get(id);
          return data?.item ? mapApiProduct(data.item) : null;
        } catch {
          return null;
        }
      }),
    ).then((rows) => {
      if (!cancelled) setItems(rows.filter(Boolean));
    });

    return () => {
      cancelled = true;
    };
  }, [idsKey]);

  if (items.length === 0) return null;

  return (
    <section className="home-section" aria-label={t('recentlyViewed.aria')}>
      <SectionHeader
        eyebrow={t('recentlyViewed.eyebrow')}
        title={t('recentlyViewed.title')}
        subtitle={t('recentlyViewed.subtitle')}
        action={{ label: t('recentlyViewed.clear'), onClick: clearRecentlyViewed }}
      />
      <ProductRail products={items} />
    </section>
  );
}
