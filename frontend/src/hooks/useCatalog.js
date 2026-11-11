import { useEffect, useState } from 'react';
import { productApi } from '../api/client';
import { DEMO_PRODUCTS, mapApiProduct } from '../data/catalog';

/**
 * Loads the catalogue once and keeps every Home section on the same data.
 * Falls back to the demo catalogue while the database has no products or the
 * API is unreachable, so the page always renders a complete structure.
 */
export default function useCatalog() {
  const [state, setState] = useState({
    products: DEMO_PRODUCTS,
    source: 'demo',
    loading: true,
    error: null,
  });

  useEffect(() => {
    let cancelled = false;

    productApi
      .list({ limit: 60 })
      .then(data => {
        if (cancelled) return;
        const rows = Array.isArray(data.items) ? data.items : [];
        if (rows.length === 0) {
          setState({ products: DEMO_PRODUCTS, source: 'demo', loading: false, error: null });
          return;
        }
        setState({
          products: rows.map(mapApiProduct),
          source: 'api',
          loading: false,
          error: null,
        });
      })
      .catch(error => {
        if (cancelled) return;
        setState({ products: DEMO_PRODUCTS, source: 'demo', loading: false, error });
      });

    return () => { cancelled = true; };
  }, []);

  return state;
}
