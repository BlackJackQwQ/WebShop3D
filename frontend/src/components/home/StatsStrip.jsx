import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import useApiHealth from '../../hooks/useApiHealth';
import useCatalogStats from '../../hooks/useCatalogStats';

function formatStat(stat, progress) {
  if (!Number.isFinite(stat.numeric) || (stat.numeric === 0 && stat.value === '—')) return stat.value;
  const current = stat.numeric * progress;
  return stat.decimals ? current.toFixed(1) : Math.round(current).toLocaleString();
}

export default function StatsStrip() {
  const { t } = useLanguage();
  const { stats } = useCatalogStats();
  const { nodeVersion } = useApiHealth();
  const stripRef = useRef(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setProgress(1);
      return undefined;
    }

    const strip = stripRef.current;
    if (!strip || typeof IntersectionObserver === 'undefined') {
      setProgress(1);
      return undefined;
    }

    let frame = null;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        const duration = 900;
        const tick = (now) => {
          const elapsed = Math.min((now - start) / duration, 1);
          const eased = 1 - (1 - elapsed) ** 3;
          setProgress(eased);
          if (elapsed < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );

    observer.observe(strip);
    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  if (!stats) return null;

  const avgRating = stats.avg_rating ?? 0;
  const items = [
    { numeric: stats.products, value: stats.products, label: t('homeStats.products') },
    { numeric: stats.categories, value: stats.categories, label: t('homeStats.categories') },
    { numeric: stats.on_sale, value: stats.on_sale, label: t('homeStats.onSale') },
    {
      numeric: avgRating,
      value: avgRating ? avgRating.toFixed(1) : '—',
      decimals: true,
      label: t('homeStats.rating'),
    },
    { numeric: Number.NaN, value: nodeVersion ?? '—', label: t('system.api') },
  ];

  return (
    <section className="home-section home-section--stats" aria-label={t('homeStats.aria')}>
      <div className="stats-strip" ref={stripRef}>
        {items.map(stat => (
          <div key={stat.label} className="stats-strip__item">
            <strong>{formatStat(stat, progress)}</strong>
            <span>{stat.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
