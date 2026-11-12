import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

const STORAGE_KEY = 'webshop3d:cart';
const MAX_QUANTITY = 99;
const CartContext = createContext(null);

const FALLBACK_IMAGE = '/Logo.png';

function normalizeItem(item) {
  const id = Number(item?.id);
  if (!Number.isFinite(id) || id <= 0) return null;

  return {
    id,
    name: String(item.name || `Product ${id}`),
    price: Number(item.price) || 0,
    image: item.image || FALLBACK_IMAGE,
    category: item.category || '',
    quantity: Math.min(MAX_QUANTITY, Math.max(1, Math.floor(Number(item.quantity) || 1))),
  };
}

function readCart() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeItem).filter(Boolean);
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(readCart);
  const [isOpen, setIsOpen] = useState(false);
  const [lastAdded, setLastAdded] = useState(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Storage can be unavailable in private mode; the cart still works in memory.
    }
  }, [items]);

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
