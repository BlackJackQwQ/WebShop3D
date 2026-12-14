/**
 * SteamDB-style time-series line chart (hand-rolled SVG, no library).
 * points: [{ label, value }] in chronological order.
 * Draws an area + line, dots at min/max/last points, and sparse x labels.
 */
export default function LineChart({ points = [], formatValue = (v) => v, emptyText = '', color = 'var(--accent)', ariaLabel = '' }) {
  const values = points.map((point) => Number(point.value || 0));
  if (!points.length || values.every((value) => !(value > 0))) {
    return emptyText ? <p style={{ color: 'var(--text-muted)' }}>{emptyText}</p> : null;
  }

  const width = 720;
  const height = 190;
  const padX = 10;
  const padTop = 18;
  const padBottom = 26;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;
  const max = Math.max(...values, 1);

  const coords = points.map((point, index) => {
    const x = points.length === 1 ? width / 2 : padX + (index / (points.length - 1)) * innerW;
    const y = padTop + innerH - (Number(point.value || 0) / max) * innerH;
    return { ...point, x, y };
  });

  const line = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const area = `${padX},${padTop + innerH} ${line} ${padX + innerW},${padTop + innerH}`;

  const maxIndex = values.indexOf(max);
  const minIndex = values.indexOf(Math.min(...values));
  const lastIndex = coords.length - 1;
  const markerIndexes = [...new Set([minIndex, lastIndex])];

  const labelIndexes = [];
  const labelCount = Math.min(6, points.length);
  for (let i = 0; i < labelCount; i += 1) {
    labelIndexes.push(Math.round((i * (points.length - 1)) / Math.max(1, labelCount - 1)));
  }

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height={height}
      role="img"
      aria-label={ariaLabel}
      style={{ display: 'block' }}
      preserveAspectRatio="none"
    >
      {[0.25, 0.5, 0.75].map((ratio) => (
        <line
          key={ratio}
          x1={padX}
          x2={padX + innerW}
          y1={padTop + innerH * ratio}
          y2={padTop + innerH * ratio}
          stroke="var(--border-subtle)"
          strokeWidth="1"
          strokeDasharray="3 4"
        />
      ))}
      <polygon points={area} fill={color} fillOpacity="0.12" stroke="none" />
      {coords.length > 1 && (
        <polyline points={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      )}
      {markerIndexes.map((index) => (
        <circle key={index} cx={coords[index].x} cy={coords[index].y} r="4" fill={color} stroke="var(--bg)" strokeWidth="1.5" />
      ))}
      <text x={padX} y={12} fontSize="11" fill="var(--text-muted)" fontFamily="var(--font-mono)">
        {formatValue(max)}
      </text>
      <text
        x={coords[lastIndex].x}
        y={Math.max(12, coords[lastIndex].y - 10)}
        fontSize="11"
        fill="var(--text)"
        fontFamily="var(--font-mono)"
        fontWeight="700"
        textAnchor="end"
      >
        {formatValue(values[lastIndex])}
      </text>
      {[...new Set(labelIndexes)].map((index) => (
        <text
          key={index}
          x={coords[index].x}
          y={height - 8}
          fontSize="10"
          fill="var(--text-muted)"
          fontFamily="var(--font-mono)"
          textAnchor={index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle'}
        >
          {coords[index].label}
        </text>
      ))}
    </svg>
  );
}
