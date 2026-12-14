import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from '../auth/AuthContext';

const LEGACY_STORAGE_KEY = 'webshop3d:cart';
const GUEST_STORAGE_KEY = 'webshop3d:cart:guest';
const USER_STORAGE_PREFIX = 'webshop3d:cart:user:';
const MAX_QUANTITY = 99;
const CartContext = createContext(null);

const FALLBACK_IMAGE = '/Logo.png';

function scopeForUser(user) {
  const id = Number(user?.id);
  return Number.isFinite(id) && id > 0 ? `${USER_STORAGE_PREFIX}${id}` : GUEST_STORAGE_KEY;
}

function normalizeItem(item) {
  const id = Number(item?.id);
  if (!Number.isFinite(id) || id <= 0) return null;

  // One-time VND switch: legacy carts stored USD-unit prices (< 1000).
  // Convert those to VND; native VND prices pass through rounded to 1.000.
  const rawPrice = Number(item.price) || 0;
  const price = rawPrice > 0 && rawPrice < 1000
    ? Math.round((rawPrice * 26000) / 1000) * 1000
    : Math.round(rawPrice / 1000) * 1000;

  return {
    id,
    name: String(item.name || `Product ${id}`),
    price,
    image: item.image || FALLBACK_IMAGE,
    category: item.category || '',
    quantity: Math.min(MAX_QUANTITY, Math.max(1, Math.floor(Number(item.quantity) || 1))),
  };
}

function readCart(key) {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeItem).filter(Boolean);
  } catch {
    return [];
  }
}

function writeCart(key, items) {
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Storage can be unavailable in private mode; the cart still works in memory.
  }
}

function dropCart(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Nothing to clean up when storage is unavailable.
  }
}

// Older builds kept every account in the single `webshop3d:cart` key, which is
// why the cart leaked between users. Move it to the guest cart once so the
// current browser does not lose the items it already had.
function migrateLegacyCart() {
  try {
    const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy === null) return;
    if (window.localStorage.getItem(GUEST_STORAGE_KEY) === null) {
      window.localStorage.setItem(GUEST_STORAGE_KEY, legacy);
    }
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore storage errors; the in-memory guest cart still works.
  }
}

function mergeCartItems(base, extra) {
  const merged = base.map(item => ({ ...item }));
  for (const item of extra) {
    const existing = merged.find(entry => entry.id === item.id);
    if (existing) {
      existing.quantity = Math.min(MAX_QUANTITY, existing.quantity + item.quantity);
    } else {
      merged.push({ ...item });
    }
  }
  return merged;
}

export function CartProvider({ children }) {
  const { user } = useAuth();
  const scope = scopeForUser(user);

  const [activeScope, setActiveScope] = useState(GUEST_STORAGE_KEY);
  const [items, setItems] = useState(() => {
    migrateLegacyCart();
    return readCart(GUEST_STORAGE_KEY);
  });
  const savedScope = useRef(GUEST_STORAGE_KEY);
  const [isOpen, setIsOpen] = useState(false);
  const [lastAdded, setLastAdded] = useState(null);

  // Login/logout switches the active cart. Load the new scope before any save
  // effect runs, and merge a guest cart into the account cart once at login.
  useEffect(() => {
    if (activeScope === scope) return;

    let next = readCart(scope);
    if (activeScope === GUEST_STORAGE_KEY) {
      const guest = readCart(GUEST_STORAGE_KEY);
      if (guest.length) {
        next = mergeCartItems(next, guest);
        writeCart(scope, next);
        dropCart(GUEST_STORAGE_KEY);
      }
    }

    savedScope.current = scope;
    setActiveScope(scope);
    setItems(next);
    setIsOpen(false);
    setLastAdded(null);
  }, [scope, activeScope]);

  // Only persist items that belong to the scope held in memory, so one
  // account's cart can never be written into another account's key.
  useEffect(() => {
    if (savedScope.current !== activeScope) return;
    writeCart(activeScope, items);
  }, [activeScope, items]);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const add = useCallback((product, quantity = 1) => {
    const id = Number(product?.id);
    if (!Number.isFinite(id) || id <= 0) return;

    const amount = Math.min(MAX_QUANTITY, Math.max(1, Math.floor(Number(quantity) || 1)));

    setItems(current => {
      const existing = current.find(item => item.id === id);
      if (existing) {
        return current.map(item =>
          item.id === id
            ? { ...item, quantity: Math.min(MAX_QUANTITY, item.quantity + amount) }
            : item
        );
      }

      return [
        ...current,
        {
          id,
          name: product.name,
          price: Number(product.price) || 0,
          image: product.image || FALLBACK_IMAGE,
          category: product.category || '',
          quantity: amount,
        },
      ];
    });

    setLastAdded({ id, at: Date.now() });
  }, []);

  const remove = useCallback((id) => {
    const productId = Number(id);
    setItems(current => current.filter(item => item.id !== productId));
  }, []);

  const setQuantity = useCallback((id, quantity) => {
    const productId = Number(id);
    const next = Math.floor(Number(quantity) || 0);

    if (next <= 0) {
      setItems(current => current.filter(item => item.id !== productId));
      return;
    }

    setItems(current =>
      current.map(item =>
        item.id === productId
          ? { ...item, quantity: Math.min(MAX_QUANTITY, next) }
          : item
      )
    );
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(() => {
    const count = items.reduce((total, item) => total + item.quantity, 0);
    const subtotal = items.reduce((total, item) => total + item.price * item.quantity, 0);

    return {
      items,
      count,
      subtotal,
      isOpen,
      lastAdded,
      add,
      remove,
      setQuantity,
      clear,
      openCart,
      closeCart,
    };
  }, [items, isOpen, lastAdded, add, remove, setQuantity, clear, openCart, closeCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error('useCart must be used inside CartProvider');
  return value;
}
