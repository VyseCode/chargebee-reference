"use client";

type Point = { label: string; amount: number };

function compactMoney(cents: number) {
  const dollars = cents / 100;
  if (dollars >= 1_000_000) return `$${(dollars / 1_000_000).toFixed(1)}m`;
  if (dollars >= 10_000) return `$${Math.round(dollars / 1_000)}k`;
  return `$${Math.round(dollars).toLocaleString()}`;
}

export function RevenueChart({
  points,
  title,
  detail,
  color = "#4569e8",
}: {
  points: Point[];
  title: string;
  detail: string;
  color?: string;
}) {
  const width = 660;
  const height = 205;
  const left = 54;
  const right = 10;
  const top = 14;
  const bottom = 28;
  const usableWidth = width - left - right;
  const usableHeight = height - top - bottom;
  const max = Math.max(100, ...points.map((point) => point.amount)) * 1.15;
  const coordinates = points.map((point, index) => {
    const x = left + (usableWidth * index) / Math.max(points.length - 1, 1);
    const y = top + usableHeight - (point.amount / max) * usableHeight;
    return { ...point, x, y };
  });
  const path = coordinates.map((point) => `${point.x},${point.y}`).join(" ");
  const areaPath =
    coordinates.length > 0
      ? `M ${coordinates[0].x},${top + usableHeight} L ${path.replaceAll(" ", " L ")} L ${coordinates.at(-1)?.x},${top + usableHeight} Z`
      : "";

  return (
    <section className="panel chart-panel">
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          <p>{detail}</p>
        </div>
        <button className="text-button range-button" type="button" aria-label="Current period">
          Last 6 months
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="m4 6 4 4 4-4" />
          </svg>
        </button>
      </div>
      {points.length === 0 ? (
        <div className="chart-empty">Revenue trends will appear as billing activity is recorded.</div>
      ) : (
        <div className="chart-plot">
          <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title} over the last six months`}>
            <defs>
              <linearGradient id={`fill-${title.replaceAll(" ", "-")}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity=".16" />
                <stop offset="100%" stopColor={color} stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0, 1, 2, 3].map((step) => {
              const y = top + (usableHeight * step) / 3;
              return (
                <g key={step}>
                  <line x1={left} x2={width - right} y1={y} y2={y} className="chart-grid-line" />
                  <text x={left - 10} y={y + 4} textAnchor="end" className="chart-axis-text">
                    {compactMoney(max * (1 - step / 3))}
                  </text>
                </g>
              );
            })}
            <path d={areaPath} fill={`url(#fill-${title.replaceAll(" ", "-")})`} />
            <polyline points={path} fill="none" stroke={color} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            {coordinates.map((point) => (
              <g key={point.label}>
                <circle cx={point.x} cy={point.y} r="4" fill="#fff" stroke={color} strokeWidth="2.5" />
                <text x={point.x} y={height - 5} textAnchor="middle" className="chart-axis-text">
                  {point.label}
                </text>
              </g>
            ))}
          </svg>
        </div>
      )}
    </section>
  );
}

export function PlanMix({
  items,
}: {
  items: { name: string; amount: number; color: string }[];
}) {
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  return (
    <section className="panel plan-mix-panel">
      <div className="panel-heading">
        <div>
          <h2>MRR by plan</h2>
          <p>Recurring revenue composition</p>
        </div>
        <button className="icon-button quiet" type="button" aria-label="More plan analytics">
          <span>···</span>
        </button>
      </div>
      {items.length === 0 ? (
        <div className="chart-empty">Add an active subscription to see your plan mix.</div>
      ) : (
        <div className="plan-mix-list">
          {items.map((item) => (
            <div className="plan-mix-row" key={item.name}>
              <div className="plan-mix-label">
                <span className="plan-dot" style={{ backgroundColor: item.color }} />
                <span>{item.name}</span>
                <strong>{total ? `${Math.round((item.amount / total) * 100)}%` : "0%"}</strong>
              </div>
              <div className="plan-mix-track">
                <span style={{ width: `${total ? (item.amount / total) * 100 : 0}%`, backgroundColor: item.color }} />
              </div>
              <small>${(item.amount / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })} MRR</small>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
