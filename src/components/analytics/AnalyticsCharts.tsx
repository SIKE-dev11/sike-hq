import React, { useMemo, useState } from 'react';
import {
  AnalyticsMetricKey,
  formatMetricValue,
  HandleSeriesPoint,
} from '../../data/handleAnalytics';

interface CircularGaugeProps {
  value: number; // 0..100
  label: string;
  sublabel?: string;
  size?: number;
  strokeWidth?: number;
  accentColor?: string;
  trackColor?: string;
}

/**
 * Crisp zero-dependency SVG circular progress gauge tuned to the dark olive / sage palette.
 */
export const CircularGauge: React.FC<CircularGaugeProps> = ({
  value,
  label,
  sublabel,
  size = 92,
  strokeWidth = 7,
  accentColor = '#8ec499',
  trackColor = 'rgba(142, 196, 153, 0.14)',
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const center = size / 2;

  return (
    <div className="flex flex-col items-center gap-1.5 min-w-0">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={`${label}: ${clamped}%`}
          className="-rotate-90"
        >
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={trackColor}
            strokeWidth={strokeWidth}
          />
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={accentColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{
              transition: 'stroke-dashoffset 480ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="font-mono text-sm font-medium text-on-surface tabular-nums leading-none">
            {clamped}%
          </span>
        </div>
      </div>
      <div className="text-center min-w-0">
        <div className="text-[11px] font-medium text-on-surface truncate">{label}</div>
        {sublabel && (
          <div className="text-[10px] text-on-surface-variant truncate">{sublabel}</div>
        )}
      </div>
    </div>
  );
};

export interface LineSeriesDef {
  id: string;
  name: string;
  color: string;
  data: HandleSeriesPoint[];
}

interface PerformanceLineChartProps {
  series: LineSeriesDef[];
  metric: AnalyticsMetricKey;
  height?: number;
  showArea?: boolean;
  ariaLabel: string;
}

/**
 * Interactive responsive SVG multi-series line & area graph with crosshair tooltip and tabular axes.
 */
export const PerformanceLineChart: React.FC<PerformanceLineChartProps> = ({
  series,
  metric,
  height = 240,
  showArea = true,
  ariaLabel,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const viewW = 680;
  const viewH = height;
  const padL = 52;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = viewW - padL - padR;
  const plotH = viewH - padT - padB;

  const labels = series[0]?.data.map((d) => d.label) ?? [];

  const { maxVal, minVal, ticks } = useMemo(() => {
    const allVals: number[] = [];
    series.forEach((s) => {
      s.data.forEach((pt) => allVals.push(pt[metric]));
    });
    if (allVals.length === 0) return { maxVal: 100, minVal: 0, ticks: [0, 50, 100] };
    const rawMax = Math.max(...allVals);
    const rawMin = Math.min(...allVals);
    const lo = metric === 'engagement' ? Math.max(0, Math.floor((rawMin - 0.5) * 2) / 2) : 0;
    const hi =
      metric === 'engagement'
        ? Math.ceil((rawMax + 0.5) * 2) / 2
        : Math.max(10, rawMax * 1.12);
    const step = (hi - lo) / 4;
    return {
      minVal: lo,
      maxVal: hi,
      ticks: [lo, lo + step, lo + step * 2, lo + step * 3, hi],
    };
  }, [series, metric]);

  const xAt = (i: number) =>
    labels.length <= 1 ? padL + plotW / 2 : padL + (i / (labels.length - 1)) * plotW;

  const yAt = (v: number) => {
    const span = maxVal - minVal || 1;
    return padT + plotH - ((v - minVal) / span) * plotH;
  };

  const buildSmoothPath = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }
    return d;
  };

  const gradIdPrefix = `sage-grad-${metric}-${series.length}`;

  const activeIdx = hoverIdx !== null && hoverIdx < labels.length ? hoverIdx : null;

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        className="w-full h-auto overflow-visible select-none"
        role="img"
        aria-label={ariaLabel}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          {series.map((s) => (
            <linearGradient
              key={s.id}
              id={`${gradIdPrefix}-${s.id}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor={s.color} stopOpacity={showArea ? 0.28 : 0} />
              <stop offset="100%" stopColor={s.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>

        {/* Horizontal subtle grid lines */}
        {ticks.map((t, idx) => {
          const y = yAt(t);
          return (
            <g key={idx}>
              <line
                x1={padL}
                x2={viewW - padR}
                y1={y}
                y2={y}
                stroke="rgba(142, 196, 153, 0.10)"
                strokeDasharray={idx === 0 ? undefined : '3 4'}
              />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fill="#9db0a0"
                fontSize="10"
                fontFamily="Spline Sans Mono, monospace"
              >
                {formatMetricValue(metric, t)}
              </text>
            </g>
          );
        })}

        {/* X axis labels */}
        {labels.map((lbl, i) => (
          <text
            key={lbl}
            x={xAt(i)}
            y={viewH - 8}
            textAnchor="middle"
            fill={activeIdx === i ? '#edf3ee' : '#9db0a0'}
            fontSize="10.5"
            fontFamily="Spline Sans Mono, monospace"
          >
            {lbl}
          </text>
        ))}

        {/* Area fills & lines */}
        {series.map((s) => {
          const pts = s.data.map((d, i) => ({ x: xAt(i), y: yAt(d[metric]) }));
          const lineD = buildSmoothPath(pts);
          const areaD =
            pts.length > 1
              ? `${lineD} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
              : '';
          return (
            <g key={s.id}>
              {showArea && areaD && (
                <path d={areaD} fill={`url(#${gradIdPrefix}-${s.id})`} />
              )}
              <path
                d={lineD}
                fill="none"
                stroke={s.color}
                strokeWidth={series.length === 1 ? 2.4 : 2}
                strokeLinecap="round"
              />
              {pts.map((p, i) => (
                <circle
                  key={`${s.id}-${i}`}
                  cx={p.x}
                  cy={p.y}
                  r={activeIdx === i ? 4.2 : series.length === 1 ? 2.8 : 2}
                  fill="#0c120d"
                  stroke={s.color}
                  strokeWidth={activeIdx === i ? 2.2 : 1.6}
                  style={{ transition: 'r 140ms ease' }}
                />
              ))}
            </g>
          );
        })}

        {/* Active vertical crosshair */}
        {activeIdx !== null && (
          <line
            x1={xAt(activeIdx)}
            x2={xAt(activeIdx)}
            y1={padT}
            y2={padT + plotH}
            stroke="rgba(142, 196, 153, 0.42)"
            strokeWidth={1}
            strokeDasharray="3 3"
          />
        )}

        {/* Invisible hit bands for smooth hover scrubbing */}
        {labels.map((lbl, i) => {
          const step = labels.length > 1 ? plotW / (labels.length - 1) : plotW;
          const x = labels.length > 1 ? xAt(i) - step / 2 : padL;
          return (
            <rect
              key={`hit-${lbl}`}
              x={Math.max(padL, x)}
              y={padT}
              width={labels.length > 1 ? step : plotW}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(i)}
            />
          );
        })}
      </svg>

      {/* Lightweight tabular tooltip */}
      {activeIdx !== null && (
        <div
          className="pointer-events-none absolute top-1 right-2 px-2.5 py-1.5 rounded-lg border glass-popover text-[11px] flex flex-col gap-1 z-10 min-w-[138px]"
        >
          <span className="font-mono text-[10px] text-on-surface-variant">
            {labels[activeIdx]}
          </span>
          {series.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-on-surface truncate">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: s.color }}
                />
                {s.name}
              </span>
              <span className="font-mono text-primary tabular-nums">
                {formatMetricValue(metric, s.data[activeIdx][metric])}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
