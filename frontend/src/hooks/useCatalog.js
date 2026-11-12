import { useCallback, useEffect, useRef, useState } from 'react';
import { productApi } from '../api/client';
import { DEMO_PRODUCTS, mapApiProduct } from '../data/catalog';

/**
 * Loads the catalogue once and keeps every Home section on the same data.
 * Falls back to the demo catalogue while the database has no products or the
 * API is unreachable, so the page always renders a complete structure.
 * The returned `reload()` lets the UI retry after a failure.
 */
export default function useCatalog() {
  const [state, setState] = useState({
    products: DEMO_PRODUCTS,
    source: 'demo',
    loading: true,
    error: null,
  });

  const requestRef = useRef(0);

  const load = useCallback(() => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;

    setState(current => ({ ...current, loading: true, error: null }));

    productApi
      .list({ limit: 60 })
      .then(data => {
        if (requestRef.current !== requestId) return;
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
        if (requestRef.current !== requestId) return;
        setState(current => ({
          ...current,
          products: DEMO_PRODUCTS,
          source: 'demo',
          loading: false,
          error,
        }));
      });
  }, []);

  useEffect(() => {
    load();
    return () => {
      // Invalidate any in-flight request when the component unmounts or the
      // effect reruns (React StrictMode mounts effects twice in development).
      requestRef.current += 1;
    };
  }, [load]);

  return { ...state, reload: load };
}
