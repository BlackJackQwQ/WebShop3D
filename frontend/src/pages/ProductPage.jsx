import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { productApi } from '../api/client';
import {
  discountPercent,
  formatPrice,
  mapApiProduct,
} from '../data/catalog';
import { useCategories } from '../categories/CategoryContext';
import { recordView } from '../hooks/useRecentlyViewed';
import { useCart } from '../cart/CartContext';
import useCatalog from '../hooks/useCatalog';
import useDocumentTitle from '../hooks/useDocumentTitle';
import PageShell from '../components/layout/PageShell';
import ProductRail from '../components/products/ProductRail';
import SectionHeader from '../components/home/SectionHeader';
import { StarIcon, TruckIcon, RotateCcwIcon, ShieldCheckIcon, ChevronLeftIcon } from '../components/icons/FlatIcons';

export default function ProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { label: categoryLabel } = useCategories();
  const { add } = useCart();
  const { products } = useCatalog();
  const isDark = theme === 'dark';

  const [state, setState] = useState({ product: null, loading: true, notFound: false });
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  const fg = isDark ? '#e2e8f0' : '#0f172a';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const border = isDark ? '#334155' : '#e2e8f0';
  const surface = isDark ? '#1e293b' : '#ffffff';
  const accent = isDark ? '#38bdf8' : '#0ea5e9';

  useDocumentTitle(
    state.product
      ? state.product.name
      : state.notFound
        ? t('productDetail.notFound')
        : t('productDetail.eyebrow')
  );

  useEffect(() => {
    const productId = Number(id);
    let cancelled = false;

    if (!Number.isFinite(productId) || productId <= 0) {
      setState({ product: null, loading: false, notFound: true });
      return undefined;
    }

    setState({ product: null, loading: true, notFound: false });
    setQuantity(1);

    productApi
      .get(productId)
      .then(data => {
        if (cancelled) return;
        if (data?.item) {
          setState({ product: mapApiProduct(data.item), loading: false, notFound: false });
        } else {
          throw new Error('not found');
        }
      })
      .catch(() => {
        if (cancelled) return;
        setState({ product: null, loading: false, notFound: true });
      });

    return () => { cancelled = true; };
  }, [id]);

  useEffect(() => {
    if (state.product?.id) recordView(state.product.id);
  }, [state.product?.id]);

  useEffect(() => {
    if (!added) return undefined;
    const timer = setTimeout(() => setAdded(false), 2200);
    return () => clearTimeout(timer);
  }, [added]);

  const related = useMemo(() => {
    if (!state.product) return [];
    const sameCategory = products.filter(
      product => product.category === state.product.category && product.id !== state.product.id
    );
    const pool = sameCategory.length > 0
      ? sameCategory
      : products.filter(product => product.id !== state.product.id);
    return pool.slice(0, 6);
  }, [products, state.product]);

  if (state.loading) {
    return (
      <PageShell wide title={t('productDetail.loading')}>
        <div className="product-detail product-detail--loading" aria-hidden="true">
          <div className="product-detail__media" style={{ backgroundColor: surface, borderColor: border }} />
          <div className="product-detail__info">
            <div className="product-skeleton" style={{ height: '1.5rem', borderColor: border, backgroundColor: surface }} />
            <div className="product-skeleton" style={{ height: '3rem', borderColor: border, backgroundColor: surface }} />
            <div className="product-skeleton" style={{ height: '1rem', borderColor: border, backgroundColor: surface }} />
          </div>
        </div>
      </PageShell>
    );
  }

  if (state.notFound || !state.product) {
    return (
      <PageShell
        wide
        eyebrow={t('productDetail.eyebrow')}
        title={t('productDetail.notFound')}
        subtitle={t('productDetail.notFoundText')}
      >
        <Link to="/catalog" className="btn-primary" style={{ backgroundColor: accent, color: '#ffffff' }}>
          {t('productDetail.back')}
        </Link>
      </PageShell>
    );
  }

  const { product } = state;
  const discount = discountPercent(product);
  const highlights = [
    { icon: <TruckIcon size={16} />, title: t('product.shipsIn'), text: t('product.fromWarehouse') },
    { icon: <RotateCcwIcon size={16} />, title: t('product.returns'), text: t('product.noQuestions') },
    { icon: <ShieldCheckIcon size={16} />, title: t('product.secureCheckout'), text: t('product.encrypted') },
  ];

  return (
    <PageShell
      wide
      eyebrow={categoryLabel(product.category)}
      title={product.name}
      actions={
        <Link to="/catalog" className="btn-secondary" style={{ borderColor: border, color: fg }}>
          <ChevronLeftIcon size={16} />
          <span>{t('productDetail.back')}</span>
        </Link>
      }
    >
      <nav
        aria-label="Breadcrumb"
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.45rem',
          fontSize: '0.8rem',
          color: muted,
          marginBottom: '1.15rem',
        }}
      >
        <Link to="/" style={{ color: muted, textDecoration: 'none' }}>{language === 'vi' ? 'Trang chủ' : 'Home'}</Link>
        <span>/</span>
        <Link to="/catalog" style={{ color: muted, textDecoration: 'none' }}>{t('secondaryNav.catalog')}</Link>
        {product.category && (
          <>
            <span>/</span>
            <Link
              to={`/catalog?category=${encodeURIComponent(product.categorySlug || product.category)}`}
              style={{ color: muted, textDecoration: 'none' }}
            >
              {categoryLabel(product.category)}
            </Link>
          </>
        )}
        <span>/</span>
        <span style={{ color: fg, fontWeight: 500 }}>{product.name}</span>
      </nav>

      <div className="product-detail">
        <div className="product-detail__media" style={{ backgroundColor: isDark ? '#0f172a' : '#f8fafc', borderColor: border }}>
          <img src={product.image} alt={product.name} />
          {discount > 0 && (
            <span className="product-detail__badge" style={{ backgroundColor: accent }}>-{discount}%</span>
          )}
        </div>

        <div className="product-detail__info">
          <span className="quickview__rating" style={{ color: muted, display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <span style={{ color: '#f59e0b', display: 'inline-flex' }}><StarIcon size={14} /></span>
            <span>{Number(product.rating || 0).toFixed(1)} · {product.reviewCount || 0} {t('product.reviews')}</span>
          </span>

          <div className="product-detail__price">
            <strong style={{ color: fg }}>{formatPrice(product.price, language)}</strong>
            {discount > 0 && (
              <s style={{ color: muted }}>{formatPrice(product.compareAtPrice, language)}</s>
            )}
            <span className="product-detail__stock" style={{ color: isDark ? '#86efac' : '#15803d' }}>
              {t('productDetail.inStock')}
            </span>
          </div>

          <p className="product-detail__description" style={{ color: muted }}>
            {product.description || t('product.defaultDescription')}
          </p>

          <div className="quickview__highlights">
            {highlights.map(item => (
              <div key={item.title} className="quickview__highlight" style={{ borderColor: border, backgroundColor: surface }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: accent, marginBottom: '0.15rem' }}>
                  {item.icon}
                  <strong style={{ color: fg }}>{item.title}</strong>
                </div>
                <span style={{ color: muted }}>{item.text}</span>
              </div>
            ))}
          </div>

          <div className="product-detail__buy">
            <div className="cart-qty" role="group" aria-label={t('cart.quantity')}>
              <button
                type="button"
                onClick={() => setQuantity(value => Math.max(1, value - 1))}
                aria-label={t('cart.decrease', { name: product.name })}
                style={{ borderColor: border, color: fg }}
              >
                −
              </button>
              <span aria-live="polite" style={{ color: fg }}>{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity(value => Math.min(99, value + 1))}
                aria-label={t('cart.increase', { name: product.name })}
                style={{ borderColor: border, color: fg }}
              >
                +
              </button>
            </div>

            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                add(product, quantity);
                setAdded(true);
              }}
              style={{ backgroundColor: accent, color: '#ffffff' }}
            >
              {added ? t('cart.added') : t('cart.add')}
            </button>

            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                add(product, quantity);
                navigate('/checkout');
              }}
              style={{ borderColor: border, color: fg }}
            >
              {language === 'vi' ? 'Mua ngay' : 'Buy now'}
            </button>
          </div>

          <p className="cart-note" style={{ color: muted }}>
            <Link to="/cart" style={{ color: accent }}>{t('cart.viewCart')}</Link>
            {' · '}
            {t('cart.saved')}
          </p>
        </div>
      </div>

      {related.length > 0 && (
        <section className="product-detail__related" aria-label={t('productDetail.related')}>
          <SectionHeader
            eyebrow={t('categoryGrid.eyebrow')}
            title={t('productDetail.related')}
            action={{ to: `/catalog?category=${encodeURIComponent(product.categorySlug || product.category || '')}`, label: t('productDetail.seeCategory') }}
          />
          <ProductRail products={related} />
        </section>
      )}
    </PageShell>
  );
}
