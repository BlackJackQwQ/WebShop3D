/**
 * Shared catalogue model.
 *
 * The storefront uses this module so the Home page and the Catalog page speak
 * the same language: same categories, same product shape, same selectors.
 * `mapApiProduct` converts API rows to that shape; no sample products are
 * generated, so an empty API result means an empty catalogue.
 */

/**
 * Built-in categories used as a storefront fallback when the categories API
 * is unreachable. Live categories come from `/api/categories`.
 */
export const BUILTIN_CATEGORIES = [
  {
    id: 'printers',
    slug: 'printers',
    name_en: 'Printers',
    name_vi: 'Máy in',
    description: 'FDM and resin 3D printers.',
  },
  {
    id: 'filament',
    slug: 'filament',
    name_en: 'Filament',
    name_vi: 'Nhựa in',
    description: 'PLA, PETG, ABS, TPU and specialty filaments.',
  },
  {
    id: 'resin',
    slug: 'resin',
    name_en: 'Resin',
    name_vi: 'Nhựa lỏng',
    description: 'Standard, tough, flexible and castable resins.',
  },
  {
    id: 'accessories',
    slug: 'accessories',
    name_en: 'Accessories',
    name_vi: 'Phụ kiện',
    description: 'Build plates, nozzles, tools and workshop gear.',
  },
  {
    id: 'parts-upgrades',
    slug: 'parts-upgrades',
    name_en: 'Parts & Upgrades',
    name_vi: 'Linh kiện & Nâng cấp',
    description: 'Hotends, extruders, boards and printer upgrades.',
  },
  {
    id: 'printed-items',
    slug: 'printed-items',
    name_en: 'Printed Items',
    name_vi: 'Sản phẩm in',
    description: 'Ready-made 3D printed decor, gifts and models.',
  },
];

export const CATEGORIES = BUILTIN_CATEGORIES.map(category => category.name_en);

export const SORT_OPTIONS = [
  { id: 'featured', labelKey: 'catalog.sortFeatured' },
  { id: 'newest', labelKey: 'catalog.sortNewest' },
  { id: 'best', labelKey: 'catalog.sortBest' },
  { id: 'deals', labelKey: 'catalog.sortDeals' },
  { id: 'price-asc', labelKey: 'catalog.sortPriceAsc' },
  { id: 'price-desc', labelKey: 'catalog.sortPriceDesc' },
];

const DAY = 24 * 60 * 60 * 1000;
const PLACEHOLDER_IMAGE = '/Logo.png';

/** Convert an API product row into the storefront product shape. */
export function mapApiProduct(row) {
  const id = Number(row.id) || 0;

  return {
    id,
    name: row.name || `Product ${id}`,
    price: Number(row.price) || 0,
    compareAtPrice: row.compare_at_price != null ? Number(row.compare_at_price) : null,
    category: row.category || '',
    categorySlug: row.category_slug || null,
    categoryNameEn: row.category_name_en || row.category || '',
    categoryNameVi: row.category_name_vi || null,
    image: row.image || PLACEHOLDER_IMAGE,
    description: row.description || '',
    rating: row.rating != null ? Number(row.rating) : null,
    reviewCount: row.review_count != null ? Number(row.review_count) : 0,
    featured: Boolean(Number(row.is_featured ?? 0)),
    createdAt: row.created_at ? String(row.created_at).replace(' ', 'T') : null,
    salesCount: row.sales_count != null ? Number(row.sales_count) : 0,
  };
}

/** Millisecond timestamp for a product date, with a safe fallback. */
function dateValue(value) {
  const time = value ? new Date(value).getTime() : 0;
  return Number.isFinite(time) ? time : 0;
}

/**
 * Storefront currency is Vietnamese đồng only. Prices are stored internally
 * in USD units; display converts at a fixed 26.000 ₫ = $1 and rounds to the
 * nearest 1.000 ₫. Keep VND_PER_USD in sync with backend/src/money.js.
 */
export const VND_PER_USD = 26000;

export function toVnd(valueUsd) {
  const number = Number(valueUsd);
  if (!Number.isFinite(number)) return 0;
  return Math.round((number * VND_PER_USD) / 1000) * 1000;
}

/** For admin money inputs: USD stored value -> VND input value. */
export function vndInputValue(valueUsd) {
  return String(toVnd(valueUsd));
}

/** For admin money inputs: VND input value -> USD stored value. */
export function usdFromVndInput(valueVnd) {
  const number = Number(valueVnd);
  if (!Number.isFinite(number)) return 0;
  return Math.round((number / VND_PER_USD) * 100) / 100;
}

export function formatPrice(value, _language = 'en') {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  return `${toVnd(number).toLocaleString('vi-VN')} ₫`;
}

export function discountPercent(product) {
  if (!product?.compareAtPrice || product.compareAtPrice <= product.price) return 0;
  return Math.round((1 - product.price / product.compareAtPrice) * 100);
}

export function selectFeatured(products, limit = 6) {
  return [...products]
    .sort((a, b) => Number(b.featured) - Number(a.featured) || b.salesCount - a.salesCount)
    .slice(0, limit);
}

export function selectDeals(products, limit = 8) {
  return products
    .filter(product => discountPercent(product) > 0)
    .sort((a, b) => discountPercent(b) - discountPercent(a))
    .slice(0, limit);
}

export function selectNewArrivals(products, limit = 8) {
  return [...products]
    .sort((a, b) => dateValue(b.createdAt) - dateValue(a.createdAt))
    .slice(0, limit);
}

export function selectBestSellers(products, limit = 6) {
  return [...products]
    .sort((a, b) => b.salesCount - a.salesCount)
    .slice(0, limit);
}

export function selectByIds(products, ids) {
  const byId = new Map(products.map(product => [product.id, product]));
  return ids.map(id => byId.get(id)).filter(Boolean);
}

export function selectCategoryCounts(products, names = CATEGORIES) {
  const counts = { All: products.length };
  names.forEach(name => { counts[name] = 0; });
  products.forEach(product => {
    if (!product.category) return;
    if (counts[product.category] == null) counts[product.category] = 0;
    counts[product.category] += 1;
  });
  return counts;
}

export function countOnSale(products) {
  return products.filter(product => discountPercent(product) > 0).length;
}

export function countNewArrivals(products, days = 14) {
  const cutoff = Date.now() - days * DAY;
  return products.filter(product => dateValue(product.createdAt) >= cutoff).length;
}

export function sortProducts(products, sort) {
  switch (sort) {
    case 'newest':
      return selectNewArrivals(products, products.length);
    case 'best':
      return selectBestSellers(products, products.length);
    case 'deals':
      return [...products].sort((a, b) => discountPercent(b) - discountPercent(a));
    case 'price-asc':
      return [...products].sort((a, b) => a.price - b.price);
    case 'price-desc':
      return [...products].sort((a, b) => b.price - a.price);
    case 'featured':
    default:
      return [...products].sort(
        (a, b) => Number(b.featured) - Number(a.featured) || b.salesCount - a.salesCount
      );
  }
}
