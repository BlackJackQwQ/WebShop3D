/**
 * Shared catalogue model and demo data.
 *
 * The storefront uses this module so the Home page and the Catalog page speak
 * the same language: same categories, same product shape, same selectors.
 * When the API returns real products, `mapApiProduct` converts them to the
 * same shape.
 */

export const CATEGORIES = [
  'Audio',
  'Keyboards',
  'Monitors',
  'Accessories',
  'Storage',
  'Cameras',
];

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

function demoProduct(id, name, price, compareAtPrice, category, options = {}) {
  const {
    sales = 0,
    daysAgo = 30,
    featured = false,
    rating = 4.5,
    reviews = 40,
    description = '',
  } = options;

  return {
    id,
    name,
    price,
    compareAtPrice,
    category,
    image: PLACEHOLDER_IMAGE,
    description,
    rating,
    reviewCount: reviews,
    featured,
    createdAt: new Date(Date.now() - daysAgo * DAY).toISOString(),
    salesCount: sales,
  };
}

export const DEMO_PRODUCTS = [
  demoProduct(1, 'Studio Headphones', 129, 169, 'Audio', { sales: 180, daysAgo: 40, featured: true, rating: 4.8, reviews: 214, description: 'Closed-back studio headphones with a balanced response.' }),
  demoProduct(2, 'Wireless Earbuds', 79, 99, 'Audio', { sales: 240, daysAgo: 8, rating: 4.6, reviews: 386, description: 'Compact earbuds with active noise cancelling.' }),
  demoProduct(3, 'Bluetooth Speaker', 59, null, 'Audio', { sales: 120, daysAgo: 65, rating: 4.4, reviews: 142, description: 'Portable speaker with a 12-hour battery.' }),
  demoProduct(4, 'USB Microphone', 99, 119, 'Audio', { sales: 90, daysAgo: 3, featured: true, rating: 4.7, reviews: 118, description: 'Cardioid USB microphone for calls and recording.' }),

  demoProduct(5, 'Mechanical Keyboard', 119, 149, 'Keyboards', { sales: 210, daysAgo: 20, featured: true, rating: 4.8, reviews: 302, description: 'Hot-swappable mechanical keyboard with tactile switches.' }),
  demoProduct(6, 'Compact 65% Keyboard', 89, null, 'Keyboards', { sales: 160, daysAgo: 5, rating: 4.5, reviews: 176, description: 'Space-saving layout with wireless connectivity.' }),
  demoProduct(7, 'Low-Profile Keyboard', 139, 159, 'Keyboards', { sales: 70, daysAgo: 55, rating: 4.3, reviews: 88, description: 'Slim aluminium keyboard for desktop setups.' }),
  demoProduct(8, 'PBT Keycap Set', 39, 49, 'Keyboards', { sales: 300, daysAgo: 12, rating: 4.6, reviews: 264, description: 'Durable PBT keycaps in a neutral colourway.' }),

  demoProduct(9, '27" 4K Monitor', 349, 429, 'Monitors', { sales: 95, daysAgo: 30, featured: true, rating: 4.7, reviews: 156, description: 'Colour-accurate 4K display with USB-C input.' }),
  demoProduct(10, 'Ultrawide Monitor', 499, 599, 'Monitors', { sales: 60, daysAgo: 90, rating: 4.6, reviews: 97, description: '34-inch ultrawide panel for multitasking.' }),
  demoProduct(11, 'Portable Monitor', 199, null, 'Monitors', { sales: 140, daysAgo: 7, rating: 4.4, reviews: 183, description: 'USB-C travel monitor with a magnetic cover.' }),
  demoProduct(12, '165Hz Gaming Monitor', 279, 329, 'Monitors', { sales: 110, daysAgo: 2, rating: 4.7, reviews: 141, description: 'Fast 1440p panel with adaptive sync.' }),

  demoProduct(13, 'Ergonomic Mouse', 49, 59, 'Accessories', { sales: 260, daysAgo: 18, featured: true, rating: 4.6, reviews: 412, description: 'Vertical mouse with programmable buttons.' }),
  demoProduct(14, 'USB-C Hub', 69, null, 'Accessories', { sales: 190, daysAgo: 4, rating: 4.5, reviews: 228, description: 'Seven-in-one hub with HDMI and card readers.' }),
  demoProduct(15, 'Laptop Stand', 45, 55, 'Accessories', { sales: 150, daysAgo: 70, rating: 4.3, reviews: 131, description: 'Adjustable aluminium stand for laptops.' }),
  demoProduct(16, 'Desk Mat', 29, null, 'Accessories', { sales: 320, daysAgo: 25, rating: 4.7, reviews: 356, description: 'Large stitched desk mat with a smooth surface.' }),

  demoProduct(17, '1TB NVMe SSD', 109, 139, 'Storage', { sales: 230, daysAgo: 14, featured: true, rating: 4.8, reviews: 274, description: 'Gen4 NVMe drive with fast sequential reads.' }),
  demoProduct(18, '2TB Portable SSD', 179, 209, 'Storage', { sales: 100, daysAgo: 6, rating: 4.6, reviews: 119, description: 'Pocket-sized SSD for backups and travel.' }),
  demoProduct(19, '128GB Flash Drive', 19, null, 'Storage', { sales: 400, daysAgo: 45, rating: 4.2, reviews: 508, description: 'Compact USB-C flash drive for everyday files.' }),
  demoProduct(20, '4TB NAS Drive', 159, null, 'Storage', { sales: 55, daysAgo: 100, rating: 4.5, reviews: 64, description: 'Reliable drive built for always-on storage.' }),

  demoProduct(21, '4K Webcam', 89, 109, 'Cameras', { sales: 170, daysAgo: 9, featured: true, rating: 4.5, reviews: 198, description: '4K webcam with auto-framing and dual mics.' }),
  demoProduct(22, 'Mirrorless Camera', 649, 749, 'Cameras', { sales: 40, daysAgo: 35, rating: 4.8, reviews: 82, description: 'Compact mirrorless body with a 24MP sensor.' }),
  demoProduct(23, 'Action Camera', 249, 299, 'Cameras', { sales: 85, daysAgo: 1, rating: 4.6, reviews: 126, description: 'Waterproof action camera with stabilisation.' }),
  demoProduct(24, 'Ring Light Kit', 59, null, 'Cameras', { sales: 130, daysAgo: 60, rating: 4.1, reviews: 94, description: 'Adjustable ring light with a desk mount.' }),
];

/** Convert an API product row into the storefront product shape. */
export function mapApiProduct(row) {
  const id = Number(row.id) || 0;
  const price = Number(row.price) || 0;

  return {
    id,
    name: row.name || `Product ${id}`,
    price,
    compareAtPrice: row.compare_at_price != null ? Number(row.compare_at_price) : null,
    category: row.category || 'Accessories',
    image: row.image || PLACEHOLDER_IMAGE,
    description: row.description || '',
    rating: row.rating != null ? Number(row.rating) : 4 + ((id % 10) / 10),
    reviewCount: row.review_count != null ? Number(row.review_count) : 10 + ((id * 7) % 150),
    featured: row.is_featured != null ? Boolean(Number(row.is_featured)) : id % 4 === 0,
    createdAt: row.created_at
      ? String(row.created_at).replace(' ', 'T')
      : new Date(Date.now() - (id % 45) * DAY).toISOString(),
    salesCount: row.sales_count != null ? Number(row.sales_count) : 5 + ((id * 13) % 200),
  };
}

export function formatPrice(value, language = 'en') {
  const number = Number(value);
  if (!Number.isFinite(number)) return '—';
  const locale = language === 'vi' ? 'vi-VN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(number);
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
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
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

export function selectCategoryCounts(products) {
  const counts = { All: products.length };
  CATEGORIES.forEach(name => { counts[name] = 0; });
  products.forEach(product => {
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
  return products.filter(product => new Date(product.createdAt).getTime() >= cutoff).length;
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
