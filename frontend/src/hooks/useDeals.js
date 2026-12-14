import { useCallback, useEffect, useState } from 'react';
import { discountApi } from '../api/client';
import { subscribeLive } from './liveEvents';

export default function useDeals() {
  const [rules, setRules] = useState([]);

  const refresh = useCallback(async () => {
    try {
      const data = await discountApi.active();
      setRules(Array.isArray(data?.items) ? data.items : []);
    } catch {
      setRules([]);
    }
  }, []);

  useEffect(() => {
    refresh();
    return subscribeLive((event) => {
      if (event.type === 'deal.changed') refresh();
    });
  }, [refresh]);

  return { rules, refresh };
}
