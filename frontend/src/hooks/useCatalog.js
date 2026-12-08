import { useCallback, useEffect, useRef, useState } from 'react';
import { productApi } from '../api/client';
import { mapApiProduct } from '../data/catalog';

/**
 * Loads the live catalogue once and keeps every Home section on the same data.
 * An empty API result is shown as an empty catalogue: the storefront never
 * replaces missing data with invented sample products.
 * The returned `reload()` lets the UI retry after a failure.
 */
export default function useCatalog() {
  const [state, setState] = useState({
    products: [],
    source: 'api',
    loading: true,
    error: null,
  });

  const requestRef = useRef(0);

  const load = useCallback(() => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;

    setState(current => ({ ...current, loading: true, error: null }));

    productApi
      .list({ limit: 100 })
      .then(data => {
        if (requestRef.current !== requestId) return;
        const rows = Array.isArray(data.items) ? data.items : [];
        setState({
          products: rows.map(mapApiProduct),
          source: 'api',
          loading: false,
          error: null,
        });
      })
      .catch(error => {
        if (requestRef.current !== requestId) return;
        setState({
          products: [],
          source: 'api',
          loading: false,
          error,
        });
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
