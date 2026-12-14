import { useCallback, useState } from 'react';
import { useLanguage } from '../../i18n/LanguageContext';
import { useLiveEvents } from '../../hooks/liveEvents';

function messageKey(event) {
  if (event.type === 'order.created') return 'live.orderCreated';
  if (event.type === 'product.updated') return 'live.productUpdated';
  if (event.type === 'deal.changed') return event.action === 'created' ? 'live.dealActivated' : 'live.dealUpdated';
  return null;
}

export default function LiveTicker() {
  const { t } = useLanguage();
  const [message, setMessage] = useState(null);

  const handleEvent = useCallback((event) => {
    const key = messageKey(event);
    if (key) setMessage(key);
  }, []);

  useLiveEvents(handleEvent);

  return (
    <section className="home-section home-section--live" aria-label={t('live.idle')}>
      <div className="live-ticker" aria-live="polite">
        <span className="live-ticker__dot" aria-hidden="true" />
        <span className="live-ticker__text">{t(message ?? 'live.idle')}</span>
        <span className="live-ticker__source">Node.js API</span>
      </div>
    </section>
  );
}
