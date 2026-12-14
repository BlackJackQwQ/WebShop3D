const DEFAULT_OPTIONS = [
  { days: 7, label: '1W' },
  { days: 30, label: '1M' },
  { days: 365, label: '1Y' },
];

/** SteamDB-style range switcher: 1 week / 1 month / 1 year. */
export default function RangeSwitch({ value, onChange, options = DEFAULT_OPTIONS, ariaLabel = 'Range' }) {
  return (
    <div role="group" aria-label={ariaLabel} style={{ display: 'flex', gap: '0.35rem' }}>
      {options.map((option) => {
        const active = value === option.days;
        return (
          <button
            key={option.days}
            type="button"
            aria-pressed={active}
            className={active ? 'btn-primary' : 'btn-secondary'}
            onClick={() => onChange?.(option.days)}
            style={active
              ? { backgroundColor: 'var(--accent)', color: 'var(--on-accent)', padding: '0.35rem 0.65rem' }
              : { borderColor: 'var(--border)', color: 'var(--text)', padding: '0.35rem 0.65rem' }}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
