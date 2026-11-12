import { useEffect, useState } from 'react';

const STORAGE_KEY = 'webshop3d:recently-viewed';
const CHANGE_EVENT = 'webshop3d:recently-viewed-change';
const MAX_ITEMS = 8;

function readIds() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(id => Number.isFinite(Number(id))).map(Number) : [];
  } catch {
    return [];
  }
}

export function recordView(id) {
  const productId = Number(id);
  if (!Number.isFinite(productId)) return;

  const next = [productId, ...readIds().filter(existing => existing !== productId)].slice(0, MAX_ITEMS);

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Storage can be unavailable in private mode; the page still works.
  }
}

export function clearRecentlyViewed() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Storage can be unavailable in private mode; the section just stays hidden.
  }
}

export default function useRecentlyViewed() {
  const [ids, setIds] = useState(readIds);

  useEffect(() => {
    const sync = () => setIds(readIds());
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return ids;
}
