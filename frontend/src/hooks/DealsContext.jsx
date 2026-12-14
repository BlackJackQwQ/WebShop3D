import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { discountApi } from '../api/client';
import { applyDeals, roundMoney } from '../orders/pricing';
import { subscribeLive } from './liveEvents';

const DealsContext = createContext(null);

/**
 * Single source of truth for active auto-discount rules on the storefront.
 * Displayed prices/badges derive from these rules (the server applies the
 * same rules again at checkout), refreshed live over SSE.
 */
export function DealsProvider({ children }) {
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

  const value = useMemo(() => ({
    rules,
    refresh,
    discountFor: (product) => applyDeals(
      [{ id: product?.id, category: product?.category, price: product?.price || 0, quantity: 1 }],
      rules,
    ),
    effectivePrice: (product) => roundMoney(
      Number(product?.price || 0) - applyDeals(
        [{ id: product?.id, category: product?.category, price: product?.price || 0, quantity: 1 }],
        rules,
      ),
    ),
  }), [rules, refresh]);

  return <DealsContext.Provider value={value}>{children}</DealsContext.Provider>;
}

export function useDealsContext() {
  const context = useContext(DealsContext);
  if (!context) throw new Error('useDealsContext must be used within DealsProvider');
  return context;
}
