import { useState } from 'react';
import type { EloHistoryItem } from '@/core/types/api';
import { EmptyState } from '@/shared/ui';

export interface EloSparklineProps {
  items: EloHistoryItem[];
  currentElo: number;
}

const SVG_WIDTH = 640;
const SVG_HEIGHT = 150;
const PAD_X = 16;
const PAD_Y = 16;

interface SparkPoint {
  x: number;
  y: number;
  val: number;
  matchLabel: string;
  delta: number | null;
}

/**
 * Pure inline SVG ELO trend chart built chronologically with interactive hover/touch tooltip and Tensor tokens.
 */
export function EloSparkline({ items, currentElo }: EloSparklineProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  if (items.length === 0) {
    return (
      <EmptyState
        title="Chưa có biến động ELO"
        description="Hoàn thành trận đấu Ranked để xem biểu đồ biến động ELO theo thời gian."
        className="py-6"
      />
    );
  }

  const chronological = [...items].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  const rawPoints = [
    {
      val: chronological[0].eloBefore,
      matchLabel: 'Trước trận #' + chronological[0].matchId,
      delta: null as number | null,
    },
    ...chronological.map((item) => ({
      val: item.eloAfter,
      matchLabel: `Trận #${item.matchId}`,
      delta: item.eloDelta,
    })),
  ];

  const values = rawPoints.map((p) => p.val);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const spread = Math.max(maxVal - minVal, 20);
  const innerWidth = SVG_WIDTH - PAD_X * 2;
  const innerHeight = SVG_HEIGHT - PAD_Y * 2;

  const points: SparkPoint[] = rawPoints.map((entry, index) => {
    const ratioX = rawPoints.length === 1 ? 0.5 : index / (rawPoints.length - 1);
    const ratioY = (entry.val - minVal) / spread;
    const x = PAD_X + ratioX * innerWidth;
    const y = SVG_HEIGHT - PAD_Y - ratioY * innerHeight;
    return {
      x: Number(x.toFixed(1)),
      y: Number(y.toFixed(1)),
      val: entry.val,
      matchLabel: entry.matchLabel,
      delta: entry.delta,
    };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPoints = `${PAD_X},${SVG_HEIGHT - PAD_Y} ${polylinePoints} ${
    points[points.length - 1].x
  },${SVG_HEIGHT - PAD_Y}`;

  const activePoint = activeIndex !== null ? points[activeIndex] ?? null : null;

  return (
    <div className="relative flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
        <span>
          Thấp nhất:{' '}
          <strong className="font-mono ca-tabular tabular-nums text-ink-secondary">
            {minVal}
          </strong>
        </span>
        <span>
          Cao nhất:{' '}
          <strong className="font-mono ca-tabular tabular-nums text-ink-secondary">
            {maxVal}
          </strong>
        </span>
        <span>
          Hiện tại:{' '}
          <strong className="font-mono ca-tabular tabular-nums text-brand">
            {currentElo}
          </strong>
        </span>
      </div>

      {activePoint ? (
        <div
          role="status"
          data-testid="elo-sparkline-tooltip"
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border-muted bg-elevated px-2.5 py-1.5 text-xs text-ink-primary"
        >
          <span className="font-medium text-ink-secondary">{activePoint.matchLabel}</span>
          <span className="font-mono font-semibold ca-tabular tabular-nums text-brand">
            {activePoint.val} ELO
            {activePoint.delta !== null
              ? ` (${activePoint.delta >= 0 ? `+${activePoint.delta}` : activePoint.delta})`
              : ''}
          </span>
        </div>
      ) : null}

      <svg
        data-testid="elo-sparkline"
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        role="img"
        aria-label={`Biểu đồ ELO từ ${minVal} đến ${maxVal}, hiện tại ${currentElo}`}
        onMouseLeave={() => setActiveIndex(null)}
        className="h-40 w-full rounded-md border border-border-subtle bg-subtle/40"
      >
        <line
          x1={PAD_X}
          y1={SVG_HEIGHT / 2}
          x2={SVG_WIDTH - PAD_X}
          y2={SVG_HEIGHT / 2}
          stroke="var(--ca-border-subtle)"
          strokeDasharray="4 4"
          strokeWidth="1"
        />
        <polygon
          points={areaPoints}
          fill="var(--ca-brand)"
          fillOpacity="0.12"
        />
        <polyline
          fill="none"
          stroke="var(--ca-brand)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polylinePoints}
        />
        {points.map((pt, index) => {
          const isActive = activeIndex === index;
          const isLatest = index === points.length - 1;
          return (
            <g
              key={`${pt.x}-${pt.y}-${index}`}
              tabIndex={0}
              role="button"
              aria-label={`${pt.matchLabel}: ${pt.val} ELO`}
              onMouseEnter={() => setActiveIndex(index)}
              onFocus={() => setActiveIndex(index)}
              onBlur={() => setActiveIndex((prev) => (prev === index ? null : prev))}
              onClick={() => setActiveIndex((prev) => (prev === index ? null : index))}
              onTouchStart={() => setActiveIndex(index)}
              className="cursor-pointer outline-none"
            >
              <circle cx={pt.x} cy={pt.y} r={10} fill="transparent" />
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isActive ? 5 : isLatest ? 4 : 2.5}
                fill={isLatest ? 'var(--ca-warning)' : 'var(--ca-brand)'}
                stroke="var(--ca-bg-surface)"
                strokeWidth="1.5"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
