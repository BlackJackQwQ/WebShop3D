import { useEffect } from 'react';

/**
 * Singleton EventSource for the Node API's SSE stream.
 * One connection feeds every subscriber (home ticker, admin toasts,
 * order page, deals refetch) via subscribeLive().
 */
const listeners = new Set();
let source = null;

function ensureSource() {
  if (source || typeof EventSource === 'undefined') return;
  source = new EventSource('/api/events/stream', { withCredentials: true });

  const dispatch = (event) => {
    let data = {};
    try {
      data = event.data ? JSON.parse(event.data) : {};
    } catch {
      data = {};
    }
    const payload = { type: event.type, ...data };
    listeners.forEach((listener) => {
      try {
        listener(payload);
      } catch {
        // A broken subscriber must not break the stream for others.
      }
    });
  };

  source.addEventListener('order.created', dispatch);
  source.addEventListener('order.status', dispatch);
  source.addEventListener('product.updated', dispatch);
  source.addEventListener('deal.changed', dispatch);
  source.addEventListener('wallet.topup_completed', dispatch);
  source.addEventListener('wallet.changed', dispatch);
  source.addEventListener('credits.changed', dispatch);
  source.addEventListener('notification.new', dispatch);
  source.addEventListener('ready', dispatch);
}

export function subscribeLive(listener) {
  ensureSource();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLiveEvents(handler) {
  useEffect(() => subscribeLive(handler), [handler]);
}
