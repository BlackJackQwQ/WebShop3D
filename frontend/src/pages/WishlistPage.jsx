import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useWishlist } from '../wishlist/WishlistContext';
import { productApi } from '../api/client';
import { mapApiProduct } from '../data/catalog';
import useDocumentTitle from '../hooks/useDocumentTitle';
import PageShell from '../components/layout/PageShell';
import ProductGrid from '../components/products/ProductGrid';
import SectionState from '../components/home/SectionState';

export default function WishlistPage() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const { ids, clear } = useWishlist();
  const isDark = theme === 'dark';
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(true);
  const idsKey = ids.join(',');

  useDocumentTitle(t('wishlist.title'));

  useEffect(() => {
    if (!idsKey) {
      setSaved([]);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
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
      if (!cancelled) {
        setSaved(rows.filter(Boolean));
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [idsKey]);

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const surface = 'var(--surface)';
  const accent = 'var(--accent)';

  return (
    <PageShell
      wide
      eyebrow={t('wishlist.eyebrow')}
      title={t('wishlist.title')}
      subtitle={t('wishlist.subtitle')}
      actions={
        ids.length > 0 ? (
          <button type="button" className="btn-secondary" onClick={clear} style={{ borderColor: border, color: fg }}>
            {t('wishlist.clear')}
          </button>
        ) : null
      }
    >
      {loading ? (
        <SectionState variant="loading" count={4} />
      ) : saved.length > 0 ? (
        <ProductGrid products={saved} />
      ) : (
        <div className="cart-empty panel" style={{ backgroundColor: surface, borderColor: border, color: muted }}>
          <p className="cart-empty__title" style={{ color: fg }}>{t('wishlist.empty')}</p>
          <p>{t('wishlist.emptyHint')}</p>
          <Link to="/catalog" className="btn-primary" style={{ backgroundColor: accent, color: 'var(--on-accent)' }}>
            {t('wishlist.browse')}
          </Link>
        </div>
      )}
    </PageShell>
  );
}
