"use client";

import { useMemo, useState } from "react";
import { Activity, BarChart2 } from "lucide-react";

export interface DailyTrendPoint {
  date: string;
  visits: number;
  uniqueVisitors: number;
}

interface VisitorTrendChartProps {
  data: DailyTrendPoint[];
  days: number;
}

function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function formatFullDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const minY = Math.min(p1.y, p2.y);
    const maxY = Math.max(p1.y, p2.y);
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.min(maxY, Math.max(minY, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.min(maxY, Math.max(minY, p2.y - (p3.y - p1.y) / 6));
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

export function VisitorTrendChart({ data, days }: VisitorTrendChartProps) {
  const [chartType, setChartType] = useState<"area" | "bar">("area");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [showUnique, setShowUnique] = useState(true);

  const width = 760;
  const height = 230;
  const pad = { top: 18, right: 16, bottom: 28, left: 42 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = useMemo(() => {
    if (!data.length) return 4;
    const peak = Math.max(1, ...data.map((d) => d.visits));
    const step = peak <= 4 ? 1 : peak <= 20 ? 5 : Math.ceil(peak / 4 / 5) * 5;
    return Math.ceil(peak / step) * step;
  }, [data]);

  const yTicks = useMemo(() => {
    return [0, 0.25, 0.5, 0.75, 1].map((ratio) => ({
      value: Math.round(maxVal * ratio),
      y: pad.top + plotH - ratio * plotH,
    }));
  }, [maxVal, pad.top, plotH]);

  const coords = useMemo(() => {
    const n = data.length;
    return data.map((item, i) => {
      const x =
        n <= 1
          ? pad.left + plotW / 2
          : pad.left + (i / (n - 1)) * plotW;
      const yVisits = pad.top + plotH - (item.visits / maxVal) * plotH;
      const yUnique = pad.top + plotH - (item.uniqueVisitors / maxVal) * plotH;
      return { ...item, index: i, x, yVisits, yUnique };
    });
  }, [data, maxVal, pad.left, pad.top, plotH, plotW]);

  const visitsLine = useMemo(
    () => buildSmoothPath(coords.map((c) => ({ x: c.x, y: c.yVisits }))),
    [coords]
  );

  const visitsArea = useMemo(() => {
    if (!coords.length) return "";
    const baseline = pad.top + plotH;
    return `${visitsLine} L ${coords[coords.length - 1].x.toFixed(2)} ${baseline} L ${coords[0].x.toFixed(2)} ${baseline} Z`;
  }, [coords, pad.top, plotH, visitsLine]);

  const uniqueLine = useMemo(
    () => buildSmoothPath(coords.map((c) => ({ x: c.x, y: c.yUnique }))),
    [coords]
  );

  const xLabels = useMemo(() => {
    if (coords.length <= 7) return coords;
    const target = 6;
    const step = Math.max(1, Math.floor((coords.length - 1) / (target - 1)));
    return coords.filter((_, idx) => idx % step === 0 || idx === coords.length - 1);
  }, [coords]);

  const activePoint =
    activeIndex !== null && coords[activeIndex] ? coords[activeIndex] : null;

  const barWidth = Math.max(4, Math.min(26, (plotW / Math.max(1, data.length)) * 0.52));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            Tren Kunjungan Harian
          </h2>
          <p className="text-xs text-muted-foreground">
            Perbandingan total kunjungan &amp; visitor unik dalam {days} hari terakhir
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowUnique((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              showUnique
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                : "border-border bg-background/50 text-muted-foreground"
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Visitor Unik
          </button>

          <div className="inline-flex rounded-lg border border-border bg-background/60 p-0.5">
            <button
              type="button"
              onClick={() => setChartType("area")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                chartType === "area"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="Grafik Area"
            >
              <Activity className="h-3.5 w-3.5" />
              Area
            </button>
            <button
              type="button"
              onClick={() => setChartType("bar")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                chartType === "bar"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
              title="Grafik Batang"
            >
              <BarChart2 className="h-3.5 w-3.5" />
              Bar
            </button>
          </div>
        </div>
      </div>

      <div
        className="relative select-none"
        onMouseLeave={() => setActiveIndex(null)}
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-56 w-full overflow-visible"
          role="img"
          aria-label="Grafik tren kunjungan harian"
        >
          <defs>
            <linearGradient id="visitsAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--color-primary, #0ea5e9)" stopOpacity="0.38" />
              <stop offset="100%" stopColor="var(--color-primary, #0ea5e9)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y-Axis Labels */}
          {yTicks.map((tick) => (
            <g key={tick.y}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={tick.y}
                y2={tick.y}
                stroke="currentColor"
                strokeOpacity="0.1"
                strokeDasharray="4 4"
              />
              <text
                x={pad.left - 8}
                y={tick.y + 3.5}
                textAnchor="end"
                fontSize="10.5"
                fill="currentColor"
                opacity="0.55"
              >
                {tick.value}
              </text>
            </g>
          ))}

          {/* X-Axis Labels */}
          {xLabels.map((pt) => (
            <text
              key={pt.date}
              x={pt.x}
              y={height - 6}
              textAnchor="middle"
              fontSize="10.5"
              fill="currentColor"
              opacity={activePoint?.index === pt.index ? 0.95 : 0.55}
              fontWeight={activePoint?.index === pt.index ? 600 : 400}
            >
              {formatShortDate(pt.date)}
            </text>
          ))}

          {/* Active Crosshair */}
          {activePoint && (
            <line
              x1={activePoint.x}
              x2={activePoint.x}
              y1={pad.top}
              y2={pad.top + plotH}
              stroke="currentColor"
              strokeOpacity="0.25"
              strokeDasharray="3 3"
            />
          )}

          {chartType === "area" ? (
            <>
              <path d={visitsArea} fill="url(#visitsAreaGrad)" />
              <path
                d={visitsLine}
                fill="none"
                stroke="var(--color-primary, #0ea5e9)"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              {showUnique && (
                <path
                  d={uniqueLine}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                  strokeLinecap="round"
                />
              )}
              {coords.map((pt) => {
                const isActive = activePoint?.index === pt.index;
                return (
                  <g key={pt.date}>
                    {(pt.visits > 0 || isActive) && (
                      <circle
                        cx={pt.x}
                        cy={pt.yVisits}
                        r={isActive ? 5.5 : 3}
                        fill="var(--color-primary, #0ea5e9)"
                        stroke="var(--color-card, #0f172a)"
                        strokeWidth="2"
                      />
                    )}
                    {showUnique && (pt.uniqueVisitors > 0 || isActive) && (
                      <circle
                        cx={pt.x}
                        cy={pt.yUnique}
                        r={isActive ? 4.5 : 2.5}
                        fill="#34d399"
                        stroke="var(--color-card, #0f172a)"
                        strokeWidth="1.5"
                      />
                    )}
                  </g>
                );
              })}
            </>
          ) : (
            coords.map((pt) => {
              const isActive = activePoint?.index === pt.index;
              const visitsH = Math.max(pt.visits > 0 ? 4 : 2, pad.top + plotH - pt.yVisits);
              const uniqueH = Math.max(
                pt.uniqueVisitors > 0 ? 4 : 0,
                pad.top + plotH - pt.yUnique
              );
              const singleW = showUnique ? barWidth * 0.54 : barWidth;
              return (
                <g key={pt.date}>
                  <rect
                    x={showUnique ? pt.x - singleW - 1 : pt.x - singleW / 2}
                    y={pad.top + plotH - visitsH}
                    width={singleW}
                    height={visitsH}
                    rx={3}
                    fill="var(--color-primary, #0ea5e9)"
                    opacity={isActive ? 1 : pt.visits > 0 ? 0.82 : 0.18}
                  />
                  {showUnique && uniqueH > 0 && (
                    <rect
                      x={pt.x + 1}
                      y={pad.top + plotH - uniqueH}
                      width={singleW}
                      height={uniqueH}
                      rx={3}
                      fill="#34d399"
                      opacity={isActive ? 1 : 0.85}
                    />
                  )}
                </g>
              );
            })
          )}

          {/* Invisible Hover Hit Zones */}
          {coords.map((pt) => {
            const sliceW = plotW / Math.max(1, coords.length);
            return (
              <rect
                key={`hit-${pt.date}`}
                x={pt.x - sliceW / 2}
                y={pad.top}
                width={sliceW}
                height={plotH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setActiveIndex(pt.index)}
                onClick={() => setActiveIndex(pt.index)}
              />
            );
          })}
        </svg>

        {/* Floating Tooltip */}
        {activePoint && (
          <div
            className="pointer-events-none absolute top-2 z-20 min-w-[165px] -translate-x-1/2 rounded-xl border border-border bg-popover/95 px-3 py-2 text-xs shadow-lg backdrop-blur-sm"
            style={{
              left: `${Math.min(84, Math.max(16, (activePoint.x / width) * 100))}%`,
            }}
          >
            <p className="mb-1.5 font-semibold text-foreground">
              {formatFullDate(activePoint.date)}
            </p>
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-primary" />
                Kunjungan
              </span>
              <span className="font-bold text-foreground">
                {activePoint.visits.toLocaleString("id-ID")}
              </span>
            </div>
            {showUnique && (
              <div className="mt-1 flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  Visitor Unik
                </span>
                <span className="font-bold text-emerald-400">
                  {activePoint.uniqueVisitors.toLocaleString("id-ID")}
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 border-t border-border/50 pt-2.5 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-primary" />
          Total Kunjungan
        </span>
        {showUnique && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            Visitor Unik
          </span>
        )}
        <span className="ml-auto text-[11px]">
          Arahkan kursor / ketuk grafik untuk detail harian
        </span>
      </div>
    </div>
  );
}
