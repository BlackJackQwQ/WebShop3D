import HeroBanner from '../components/HeroBanner';
import ValuePropsStrip from '../components/home/ValuePropsStrip';
import CategoryGrid from '../components/home/CategoryGrid';
import FeaturedProducts from '../components/home/FeaturedProducts';
import DealRail from '../components/home/DealRail';
import NewArrivalRail from '../components/home/NewArrivalRail';
import PromoBanner from '../components/home/PromoBanner';
import BestSellers from '../components/home/BestSellers';
import RecentlyViewed from '../components/home/RecentlyViewed';
import NewsletterCta from '../components/home/NewsletterCta';
import DataNotice from '../components/home/DataNotice';
import { useLanguage } from '../i18n/LanguageContext';
import useDocumentTitle from '../hooks/useDocumentTitle';
import useCatalog from '../hooks/useCatalog';

export default function HomePage() {
  const { t } = useLanguage();
  const { products, loading, source, error, reload } = useCatalog();

  useDocumentTitle(t('home.metaTitle'));

  return (
    <main className="home-page">
      <HeroBanner />

      <div className="home-content">
        {!loading && source === 'demo' && (
          <div className="home-shell home-shell--notice">
            <DataNotice error={Boolean(error)} onRetry={reload} />
          </div>
        )}
        <div className="home-shell"><ValuePropsStrip /></div>
        <div className="home-shell"><CategoryGrid products={products} loading={loading} /></div>
        <div className="home-shell"><FeaturedProducts products={products} loading={loading} /></div>
        <div className="home-shell"><DealRail products={products} loading={loading} /></div>
        <div className="home-shell"><NewArrivalRail products={products} loading={loading} /></div>
        <div className="home-shell"><PromoBanner /></div>
        <div className="home-shell"><BestSellers products={products} loading={loading} /></div>
        <div className="home-shell"><RecentlyViewed products={products} /></div>
        <div className="home-shell"><NewsletterCta /></div>
      </div>
    </main>
  );
}
