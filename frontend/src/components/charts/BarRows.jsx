/**
 * Hand-rolled horizontal bar rows in the existing analytics style.
 * rows: [{ key, label, value (number), display (string) }]
 */
export default function BarRows({ rows = [], emptyText = '' }) {
  if (!rows.length) {
    return emptyText ? <p style={{ color: 'var(--text-muted)' }}>{emptyText}</p> : null;
  }
  const max = Math.max(1, ...rows.map(row => Number(row.value || 0)));
  return (
    <div className="analytics-bars">
      {rows.map(row => (
        <div key={row.key} className="analytics-bar-row">
          <span className="analytics-bar-day" style={{ width: '4.5rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {row.label}
          </span>
          <span className="analytics-bar-track">
            <span
              className="analytics-bar-fill"
              style={{ width: `${Math.max(2, (Number(row.value || 0) / max) * 100)}%` }}
            />
          </span>
          <strong>{row.display}</strong>
        </div>
      ))}
    </div>
  );
}
