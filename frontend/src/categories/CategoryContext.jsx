import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { categoryApi } from '../api/client';
import { BUILTIN_CATEGORIES } from '../data/catalog';
import { useLanguage } from '../i18n/LanguageContext';
import { translateCategory } from '../i18n/translations';

const CategoryContext = createContext(null);

function fallbackCategories() {
  return BUILTIN_CATEGORIES.map((category, index) => ({
    ...category,
    id: index + 1,
    product_count: null,
  }));
}

function mapCategory(row) {
  return {
    id: Number(row.id) || 0,
    slug: row.slug || '',
    name_en: row.name_en || '',
    name_vi: row.name_vi || '',
    description: row.description || '',
    product_count: row.product_count != null ? Number(row.product_count) : 0,
  };
}

/**
 * Loads the live category list for the storefront and dashboard.
 * When the API is unreachable, the six built-in categories keep navigation and
 * filters usable; no product data is invented.
 */
export function CategoryProvider({ children }) {
  const { language } = useLanguage();
  const [state, setState] = useState({
    categories: fallbackCategories(),
    loading: true,
    error: null,
  });
  const requestRef = useRef(0);

  const load = useCallback(() => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;

    setState(current => ({ ...current, loading: true, error: null }));

    return categoryApi
      .list()
      .then(data => {
        if (requestRef.current !== requestId) return;
        const rows = Array.isArray(data.items) ? data.items : [];
        setState({
          categories: rows.length > 0 ? rows.map(mapCategory) : fallbackCategories(),
          loading: false,
          error: null,
        });
      })
      .catch(error => {
        if (requestRef.current !== requestId) return;
        setState({
          categories: fallbackCategories(),
          loading: false,
          error,
        });
      });
  }, []);

  useEffect(() => {
    load();
    return () => {
      requestRef.current += 1;
    };
  }, [load]);

  const value = useMemo(() => {
    const categories = state.categories;
    const byName = new Map();
    const bySlug = new Map();

    categories.forEach(category => {
      if (category.name_en) byName.set(category.name_en, category);
      if (category.name_vi) byName.set(category.name_vi, category);
      if (category.slug) bySlug.set(category.slug, category);
    });

    const find = value => bySlug.get(value) || byName.get(value) || null;

    const label = value => {
      if (!value) return '';
      const category = find(value);
      if (!category) return translateCategory(language, value);
      if (language === 'vi' && category.name_vi) return category.name_vi;
      return category.name_en;
    };

    const nameFor = value => {
      if (!value) return '';
      const category = find(value);
      return category ? category.name_en : value;
    };

    const slugFor = value => {
      if (!value) return '';
      const category = find(value);
      return category ? category.slug : value;
    };

    return {
      ...state,
      reload: load,
      label,
      nameFor,
      slugFor,
      byName,
      bySlug,
    };
  }, [state, language, load]);

  return <CategoryContext.Provider value={value}>{children}</CategoryContext.Provider>;
}

export function useCategories() {
  const context = useContext(CategoryContext);
  if (!context) {
    throw new Error('useCategories must be used inside CategoryProvider.');
  }
  return context;
}
