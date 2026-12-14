import { Link } from 'react-router-dom';
import { useTheme } from '../../theme/ThemeContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { useCategories } from '../../categories/CategoryContext';
import SectionHeader from './SectionHeader';
import { PrinterIcon, SpoolIcon, DropletIcon, WrenchIcon, CogIcon, CubeIcon } from '../icons/FlatIcons';

const CATEGORY_ICONS = {
  Printers: <PrinterIcon />,
  Filament: <SpoolIcon />,
  Resin: <DropletIcon />,
  Accessories: <WrenchIcon />,
  'Parts & Upgrades': <CogIcon />,
  'Printed Items': <CubeIcon />,
};

export default function CategoryGrid() {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const { categories, label, loading } = useCategories();
  const isDark = theme === 'dark';

  const fg = 'var(--text)';
  const muted = 'var(--text-muted)';
  const border = 'var(--border)';
  const accent = 'var(--accent)';
  const accentSoft = 'var(--accent-soft)';

  return (
    <section className="home-section" aria-label={t('categoryGrid.aria')}>
      <SectionHeader
        eyebrow={t('categoryGrid.eyebrow')}
        title={t('categoryGrid.title')}
        subtitle={t('categoryGrid.subtitle')}
        action={{ to: '/catalog', label: t('categoryGrid.allProducts') }}
      />

      <div className="category-grid">
        {categories.map(category => (
          <Link
            key={category.slug}
            className="category-card"
            to={`/catalog?category=${encodeURIComponent(category.slug)}`}
            style={{ borderColor: border, backgroundColor: 'var(--surface)', color: fg }}
          >
            <span className="category-card__mark" aria-hidden="true" style={{ backgroundColor: accentSoft, color: accent }}>
              {CATEGORY_ICONS[category.name_en] || <CubeIcon />}
            </span>
            <span className="category-card__name">{label(category.name_en)}</span>
            <span className="category-card__count" style={{ color: muted }}>
              {loading
                ? t('common.loading')
                : t('categoryGrid.productCount', { count: category.product_count ?? 0 })}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
