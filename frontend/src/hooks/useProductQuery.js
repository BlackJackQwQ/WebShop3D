import { useCallback, useEffect, useRef, useState } from 'react';
import { productApi } from '../api/client';
import { mapApiProduct } from '../data/catalog';

/**
 * Server-driven product query (search/category/sort/price/sale all run in
 * the Node API). Pass a stable params object; refetches when it changes.
 */
export default function useProductQuery(params = {}) {
  const [state, setState] = useState({ products: [], total: 0, loading: true, error: null });
  const requestRef = useRef(0);
  const key = JSON.stringify(params);

  const load = useCallback(() => {
    const requestId = requestRef.current + 1;
    requestRef.current = requestId;
    setState(current => ({ ...current, loading: true, error: null }));

    const query = JSON.parse(key);
    productApi.list(query)
      .then((data) => {
        if (requestRef.current !== requestId) return;
        const rows = Array.isArray(data.items) ? data.items : [];
        setState({
          products: rows.map(mapApiProduct),
          total: Number(data.total ?? rows.length),
          loading: false,
          error: null,
        });
      })
      .catch((error) => {
        if (requestRef.current !== requestId) return;
        setState({ products: [], total: 0, loading: false, error });
      });
  }, [key]);

  useEffect(() => {
    load();
    return () => {
      requestRef.current += 1;
    };
  }, [load]);

  return { ...state, reload: load };
}
