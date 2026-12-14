import { useEffect } from 'react';
import HeroBanner from '../components/HeroBanner';
import StatsStrip from '../components/home/StatsStrip';
import LiveTicker from '../components/home/LiveTicker';
import ValuePropsStrip from '../components/home/ValuePropsStrip';
import CategoryGrid from '../components/home/CategoryGrid';
import FeaturedProducts from '../components/home/FeaturedProducts';
import TopRated from '../components/home/TopRated';
import DealRail from '../components/home/DealRail';
import NewArrivalRail from '../components/home/NewArrivalRail';
import PromoBanner from '../components/home/PromoBanner';
import BestSellers from '../components/home/BestSellers';
import RecentlyViewed from '../components/home/RecentlyViewed';
import NewsletterCta from '../components/home/NewsletterCta';
import { useLanguage } from '../i18n/LanguageContext';
import useDocumentTitle from '../hooks/useDocumentTitle';
import useRecentlyViewed from '../hooks/useRecentlyViewed';

export default function HomePage() {
  const { t } = useLanguage();
  const recentIds = useRecentlyViewed();

  useDocumentTitle(t('home.metaTitle'));

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;

    const elements = document.querySelectorAll('.home-content .home-section');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -40px 0px' },
    );

    elements.forEach((element, index) => {
      element.classList.add('reveal');
      element.style.transitionDelay = `${Math.min(index % 4, 3) * 70}ms`;
      observer.observe(element);
    });

    return () => observer.disconnect();
  }, []);

  return (
    <main className="home-page">
      <HeroBanner />

      <div className="home-content">
        <div className="home-shell"><StatsStrip /></div>
        <div className="home-shell"><LiveTicker /></div>
        <div className="home-shell"><ValuePropsStrip /></div>
        <div className="home-shell"><CategoryGrid /></div>
        <div className="home-shell"><FeaturedProducts /></div>
        <div className="home-shell"><TopRated /></div>
        <div className="home-shell"><DealRail /></div>
        <div className="home-shell"><NewArrivalRail /></div>
        <div className="home-shell"><PromoBanner /></div>
        <div className="home-shell"><BestSellers /></div>
        {recentIds.length > 0 && (
          <div className="home-shell"><RecentlyViewed /></div>
        )}
        <div className="home-shell"><NewsletterCta /></div>
      </div>
    </main>
  );
}
