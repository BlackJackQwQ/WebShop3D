import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'webshop3d:wishlist';
const WishlistContext = createContext(null);

function loadWishlist() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(id => Number.isFinite(Number(id))) : [];
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }) {
  const [ids, setIds] = useState(loadWishlist);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    } catch {
      // Storage can be unavailable (private mode); wishlist still works in-memory.
    }
  }, [ids]);

  const toggle = useCallback((id) => {
    setIds(current => (current.includes(id) ? current.filter(item => item !== id) : [...current, id]));
  }, []);

  const clear = useCallback(() => setIds([]), []);

  const value = useMemo(() => ({
    ids,
    count: ids.length,
    toggle,
    clear,
    has: id => ids.includes(id),
  }), [ids, toggle, clear]);

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) throw new Error('useWishlist must be used within WishlistProvider');
  return context;
}
