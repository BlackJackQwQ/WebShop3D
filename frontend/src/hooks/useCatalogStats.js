import { useCallback, useEffect, useState } from 'react';
import { productApi } from '../api/client';

export default function useCatalogStats() {
  const [stats, setStats] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await productApi.stats();
      setStats(data?.stats ?? null);
    } catch {
      setStats(null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { stats, reload: load };
}
