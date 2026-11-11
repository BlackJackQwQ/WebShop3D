import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import QuickViewModal from './QuickViewModal';
import { recordView } from '../../hooks/useRecentlyViewed';

const QuickViewContext = createContext(null);

export function QuickViewProvider({ children }) {
  const [product, setProduct] = useState(null);

  const open = useCallback((next) => {
    setProduct(next);
    if (next?.id != null) recordView(next.id);
  }, []);

  const close = useCallback(() => setProduct(null), []);

  const value = useMemo(() => ({ product, open, close }), [product, open, close]);

  return (
    <QuickViewContext.Provider value={value}>
      {children}
      <QuickViewModal product={product} onClose={close} />
    </QuickViewContext.Provider>
  );
}

export function useQuickView() {
  const value = useContext(QuickViewContext);
  if (!value) {
    throw new Error('useQuickView must be used inside QuickViewProvider');
  }
  return value;
}
