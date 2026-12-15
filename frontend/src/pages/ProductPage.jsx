import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { productApi } from '../api/client';
import {
  formatPrice,
  mapApiProduct,
} from '../data/catalog';
import { useDealsContext } from '../hooks/DealsContext';
import { useCategories } from '../categories/CategoryContext';
import { recordView } from '../hooks/useRecentlyViewed';
import { useCart } from '../cart/CartContext';
import { useAuth } from '../auth/AuthContext';
import { useWishlist } from '../wishlist/WishlistContext';
import useProductQuery from '../hooks/useProductQuery';
import useDocumentTitle from '../hooks/useDocumentTitle';
import PageShell from '../components/layout/PageShell';
import ProductRail from '../components/products/ProductRail';
import SectionHeader from '../components/home/SectionHeader';
import { StarIcon, TruckIcon, RotateCcwIcon, ShieldCheckIcon, ChevronLeftIcon, HeartIcon } from '../components/icons/FlatIcons';

export default function ProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const { label: categoryLabel } = useCategories();
  const { add } = useCart();
  const { user, ready } = useAuth();
  const { has, toggle } = useWishlist();
  const { discountFor, effectivePrice } = useDealsContext();
  const isDark = theme === 'dark';

  const [state, setState] = useState({ product: null, loading: true, notFound: false });
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const buyRef = useRef(null);
  const [reviews, setReviews] = useState([]);
  const [myRating, setMyRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewThanks, setReviewThanks] = useState(false);

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const surface = 'var(--surface)';
  const accent = 'var(--accent)';

  useDocumentTitle(
    state.product
      ? state.product.name
      : state.notFound
        ? t('productDetail.notFound')
        : t('productDetail.eyebrow')
  );

  useEffect(() => {
    const buyBlock = buyRef.current;
    if (!buyBlock || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowStickyBar(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      },
      { threshold: 0 },
    );
    observer.observe(buyBlock);
    return () => observer.disconnect();
  }, [state.product]);

  useEffect(() => {
    const productId = Number(id);
    if (!Number.isFinite(productId) || productId <= 0) return undefined;
    let cancelled = false;
    productApi.reviews(productId)
      .then((data) => {
        if (!cancelled) setReviews(Array.isArray(data?.items) ? data.items : []);
      })
      .catch(() => {
        if (!cancelled) setReviews([]);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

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

  const { products: relatedPool } = useProductQuery({
    category: state.product?.categorySlug || state.product?.category || '',
    limit: 7,
  });
  const related = state.product
    ? relatedPool.filter(product => product.id !== state.product.id).slice(0, 6)
    : [];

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
        <Link to="/catalog" className="btn-primary" style={{ backgroundColor: accent, color: 'var(--on-accent)' }}>
          {t('productDetail.back')}
        </Link>
      </PageShell>
    );
  }

  const { product } = state;
  const dealDiscount = discountFor(product);
  const displayPrice = effectivePrice(product);
  const discount = product.price > 0 ? Math.round((dealDiscount / product.price) * 100) : 0;
  const highlights = [
    { icon: <TruckIcon size={16} />, title: t('product.shipsIn'), text: t('product.fromWarehouse') },
    { icon: <RotateCcwIcon size={16} />, title: t('product.returns'), text: t('product.noQuestions') },
    { icon: <ShieldCheckIcon size={16} />, title: t('product.secureCheckout'), text: t('product.encrypted') },
  ];

  const submitReview = async (event) => {
    event.preventDefault();
    setReviewSubmitting(true);
    setReviewError('');
    setReviewThanks(false);
    try {
      const data = await productApi.addReview(product.id, { rating: myRating, comment: reviewComment.trim() });
      const fresh = await productApi.reviews(product.id);
      setReviews(Array.isArray(fresh?.items) ? fresh.items : []);
      if (data?.aggregate) {
        setState(current => ({
          ...current,
          product: current.product
            ? { ...current.product, rating: data.aggregate.rating, reviewCount: data.aggregate.review_count }
            : current.product,
        }));
      }
      setReviewComment('');
      setReviewThanks(true);
    } catch (submitError) {
      setReviewError(submitError.message || t('reviews.submit'));
    } finally {
      setReviewSubmitting(false);
    }
  };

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
        <div className="product-detail__media" style={{ backgroundColor: 'var(--bg)', borderColor: border }}>
          <img src={product.image} alt={product.name} />
          {discount > 0 && (
            <span className="product-detail__badge" style={{ backgroundColor: accent }}>-{discount}%</span>
          )}
        </div>

        <div className="product-detail__info">
          <span className="quickview__rating" style={{ color: muted, display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <span style={{ color: 'var(--star)', display: 'inline-flex' }}><StarIcon size={14} /></span>
            <span>{Number(product.rating || 0).toFixed(1)} · {product.reviewCount || 0} {t('product.reviews')}</span>
          </span>

          <div className="product-detail__price">
            <strong style={{ color: fg }}>{formatPrice(displayPrice, language)}</strong>
            {dealDiscount > 0 && (
              <s style={{ color: muted }}>{formatPrice(product.price, language)}</s>
            )}
            <span className="product-detail__stock" style={{ color: product.stock !== undefined && product.stock <= 0 ? 'var(--danger)' : 'var(--success)' }}>
              {product.stock !== undefined && product.stock <= 0 ? t('product.outOfStock') : t('productDetail.inStock')}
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

          <div className="product-detail__buy" ref={buyRef}>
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
              disabled={product.stock !== undefined && product.stock <= 0}
              onClick={() => {
                add(product, quantity);
                setAdded(true);
              }}
              style={{ backgroundColor: accent, color: 'var(--on-accent)' }}
            >
              {product.stock !== undefined && product.stock <= 0 ? t('product.outOfStock') : added ? t('cart.added') : t('cart.add')}
            </button>

            <button
              type="button"
              className="btn-secondary"
              disabled={product.stock !== undefined && product.stock <= 0}
              onClick={() => {
                add(product, quantity);
                navigate('/checkout');
              }}
              style={{ borderColor: border, color: fg }}
            >
              {language === 'vi' ? 'Mua ngay' : 'Buy now'}
            </button>

            <button
              type="button"
              className={`btn-secondary product-detail__wish${has(product.id) ? ' is-active' : ''}`}
              onClick={() => toggle(product.id)}
              aria-pressed={has(product.id)}
              aria-label={`${t('wishlist.toggle')}: ${product.name}`}
              title={t('wishlist.toggle')}
              style={{ borderColor: border, color: has(product.id) ? accent : fg }}
            >
              <HeartIcon size={16} filled={has(product.id)} />
            </button>
          </div>

          <p className="cart-note" style={{ color: muted }}>
            <Link to="/cart" style={{ color: accent }}>{t('cart.viewCart')}</Link>
            {' · '}
            {t('cart.saved')}
          </p>
        </div>
      </div>

      <section className="product-reviews" aria-label={t('reviews.title')}>
        <SectionHeader
          eyebrow={t('reviews.eyebrow')}
          title={t('reviews.title')}
          subtitle={t('reviews.subtitle')}
        />

        {reviews.length > 0 ? (
          <ul className="product-reviews__list">
            {reviews.map(review => (
              <li key={review.id} className="product-reviews__item panel" style={{ backgroundColor: surface, borderColor: border }}>
                <div className="product-reviews__head">
                  <strong style={{ color: fg }}>{review.author_name || '—'}</strong>
                  <span className="product-reviews__stars" aria-label={`${review.rating}/5`}>
                    {[1, 2, 3, 4, 5].map(value => (
                      <span key={value} style={{ color: value <= review.rating ? 'var(--star)' : 'var(--border-strong)' }}>
                        <StarIcon size={12} />
                      </span>
                    ))}
                  </span>
                </div>
                {review.comment && <p style={{ color: muted }}>{review.comment}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="product-reviews__empty" style={{ color: muted }}>{t('reviews.empty')}</p>
        )}

        {ready && user ? (
          <form className="product-reviews__form panel" style={{ backgroundColor: surface, borderColor: border }} onSubmit={submitReview}>
            <h3 style={{ color: fg }}>{t('reviews.writeTitle')}</h3>
            <div className="product-reviews__rating" role="radiogroup" aria-label={t('reviews.yourRating')}>
              {[1, 2, 3, 4, 5].map(value => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={myRating === value}
                  aria-label={`${value}/5`}
                  className={`review-star${value <= myRating ? ' is-on' : ''}`}
                  onClick={() => setMyRating(value)}
                >
                  <StarIcon size={20} />
                </button>
              ))}
            </div>
            <label className="product-reviews__comment">
              <span style={{ color: muted }}>{t('reviews.comment')}</span>
              <textarea
                value={reviewComment}
                onChange={event => setReviewComment(event.target.value)}
                maxLength={1000}
                rows={3}
                style={{ borderColor: border, backgroundColor: 'var(--bg)', color: fg }}
              />
            </label>
            {reviewError && <p role="alert" style={{ color: 'var(--danger)' }}>{reviewError}</p>}
            {reviewThanks && <p role="status" style={{ color: 'var(--success)' }}>{t('reviews.posted')}</p>}
            <button type="submit" className="btn-primary" disabled={reviewSubmitting} style={{ backgroundColor: accent, color: 'var(--on-accent)' }}>
              {t('reviews.submit')}
            </button>
          </form>
        ) : ready ? (
          <p className="product-reviews__login" style={{ color: muted }}>
            {t('reviews.loginPrompt')}{' '}
            <Link to="/login" style={{ color: accent }}>{t('reviews.login')}</Link>
          </p>
        ) : null}
      </section>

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

      <div className={`product-sticky-bar${showStickyBar ? ' is-visible' : ''}`} aria-hidden={!showStickyBar}>
        <img src={product.image} alt="" className="product-sticky-bar__thumb" />
        <span className="product-sticky-bar__name">{product.name}</span>
        <strong className="product-sticky-bar__price">{formatPrice(displayPrice, language)}</strong>
        <button
          type="button"
          className="btn-primary"
          disabled={product.stock !== undefined && product.stock <= 0}
          tabIndex={showStickyBar ? 0 : -1}
          onClick={() => {
            add(product, quantity);
            setAdded(true);
          }}
          style={{ backgroundColor: accent, color: 'var(--on-accent)' }}
        >
          {product.stock !== undefined && product.stock <= 0 ? t('product.outOfStock') : added ? t('cart.added') : t('cart.add')}
        </button>
      </div>
    </PageShell>
  );
}
