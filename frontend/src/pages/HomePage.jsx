import HeroBanner from '../components/HeroBanner';
import ContentPicker from '../components/ContentPicker';
import LoopSection from '../components/LoopSection';
import ProductDisplay from '../components/ProductDisplay';

const HOT_PRODUCTS = [
  { id: 1, name: 'Hot Item 1', price: '$99', img: '/Logo.png' },
  { id: 2, name: 'Hot Item 2', price: '$89', img: '/Logo.png' },
  { id: 3, name: 'Hot Item 3', price: '$79', img: '/Logo.png' },
  { id: 4, name: 'Hot Item 4', price: '$69', img: '/Logo.png' },
  { id: 5, name: 'Hot Item 5', price: '$59', img: '/Logo.png' },
  { id: 6, name: 'Hot Item 6', price: '$49', img: '/Logo.png' },
];

const DISCOUNT_PRODUCTS = [
  { id: 7, name: 'Discount 1', price: '$29', img: '/Logo.png' },
  { id: 8, name: 'Discount 2', price: '$39', img: '/Logo.png' },
  { id: 9, name: 'Discount 3', price: '$19', img: '/Logo.png' },
  { id: 10, name: 'Discount 4', price: '$25', img: '/Logo.png' },
  { id: 11, name: 'Discount 5', price: '$15', img: '/Logo.png' },
  { id: 12, name: 'Discount 6', price: '$35', img: '/Logo.png' },
];

export default function HomePage() {
  return (
    <main className="home-page">
      <HeroBanner />

      <div className="home-content">
        <div className="home-shell">
          <ContentPicker />
        </div>

        <div className="home-shell">
          <LoopSection title="Hot" products={HOT_PRODUCTS} />
          <LoopSection title="Discount" products={DISCOUNT_PRODUCTS} />
        </div>

        <div className="home-shell home-shell--products">
          <ProductDisplay title="Trending now" padded={false} />
        </div>
      </div>
    </main>
  );
}
