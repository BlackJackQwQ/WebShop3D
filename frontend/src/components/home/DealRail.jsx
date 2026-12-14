import { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import useProductQuery from '../../hooks/useProductQuery';
import { discountApi } from '../../api/client';
import { mapApiProduct } from '../../data/catalog';
import { useLiveEvents } from '../../hooks/liveEvents';
import ProductRail from '../products/ProductRail';
import SectionHeader from './SectionHeader';
import SectionState from './SectionState';

function formatRemaining(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '00:00:00';
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = value => String(value).padStart(2, '0');
  return days > 0 ? `${days}d ${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export default function DealRail() {
  const { t } = useLanguage();
  const [autoDeals, setAutoDeals] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const { products: saleDeals, loading: saleLoading } = useProductQuery({ sale: true, sort: 'deals', limit: 8 });

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      discountApi.products()
        .then((data) => {
          if (!cancelled) setAutoDeals(Array.isArray(data?.items) ? data.items : []);
        })
        .catch(() => {
          if (!cancelled) setAutoDeals([]);
        });
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  useLiveEvents((event) => {
    if (event.type === 'deal.changed') {
      discountApi.products()
        .then((data) => setAutoDeals(Array.isArray(data?.items) ? data.items : []))
        .catch(() => setAutoDeals([]));
    }
  });

  const hasAuto = Boolean(autoDeals && autoDeals.length > 0);
  const deals = hasAuto ? autoDeals.map(mapApiProduct) : saleDeals;
  const loading = autoDeals === null || (!hasAuto && saleLoading);

  const endsAt = useMemo(() => {
    if (!hasAuto) return null;
    const ends = autoDeals.map(item => item.deal_ends_at).filter(Boolean).sort();
    return ends[0] ?? null;
  }, [autoDeals, hasAuto]);

  useEffect(() => {
    if (!endsAt) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [endsAt]);

  if (!loading && deals.length === 0) return null;

  const remaining = endsAt ? new Date(String(endsAt).replace(' ', 'T')).getTime() - now : null;

  return (
    <section className="home-section" aria-label={t('deals.aria')}>
      <SectionHeader
        eyebrow={t('deals.eyebrow')}
        title={t('deals.title')}
        subtitle={t('deals.subtitle')}
        action={{ to: '/catalog?sort=deals', label: t('deals.action') }}
      />

      {endsAt && remaining !== null && remaining > 0 && (
        <p className="deal-countdown" aria-live="off">
          <span className="deal-countdown__badge">{t('deals.autoBadge')}</span>
          {t('deals.endsIn', { time: formatRemaining(remaining) })}
        </p>
      )}

      {loading ? (
        <SectionState variant="loading" count={6} />
      ) : (
        <ProductRail products={deals} />
      )}
    </section>
  );
}
