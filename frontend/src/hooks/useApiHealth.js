import { useCallback, useEffect, useState } from 'react';

export default function useApiHealth() {
  const [health, setHealth] = useState(null);
  const [status, setStatus] = useState('checking');
  const [latencyMs, setLatencyMs] = useState(null);

  const refresh = useCallback(async () => {
    setStatus('checking');
    const start = performance.now();
    try {
      const response = await fetch('/api/health', { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('unhealthy');
      const data = await response.json();
      if (!data.ok) throw new Error('unhealthy');
      setLatencyMs(Math.max(0, Math.round(performance.now() - start)));
      setHealth(data);
      setStatus('online');
    } catch {
      setLatencyMs(Math.max(0, Math.round(performance.now() - start)));
      setHealth(null);
      setStatus('offline');
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return {
    status,
    latencyMs,
    refresh,
    nodeVersion: health?.node ?? null,
    database: health?.database ?? null,
    products: health?.database?.products ?? null,
    accounts: health?.database?.accounts ?? null,
  };
}
