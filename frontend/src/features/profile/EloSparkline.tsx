import type { EloHistoryItem } from '@/core/types/api';
import { EmptyState } from '@/shared/ui';

export interface EloSparklineProps {
  items: EloHistoryItem[];
  currentElo: number;
}

const SVG_WIDTH = 360;
const SVG_HEIGHT = 120;
const PAD_X = 16;
const PAD_Y = 16;

/**
 * Pure inline SVG ELO trend chart built chronologically without external chart libraries or network calls.
 */
export function EloSparkline({ items, currentElo }: EloSparklineProps) {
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

  const values = [
    chronological[0].eloBefore,
    ...chronological.map((item) => item.eloAfter),
  ];

  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const spread = Math.max(maxVal - minVal, 20);
  const innerWidth = SVG_WIDTH - PAD_X * 2;
  const innerHeight = SVG_HEIGHT - PAD_Y * 2;

  const points = values.map((val, index) => {
    const ratioX = values.length === 1 ? 0.5 : index / (values.length - 1);
    const ratioY = (val - minVal) / spread;
    const x = PAD_X + ratioX * innerWidth;
    const y = SVG_HEIGHT - PAD_Y - ratioY * innerHeight;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), val };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPoints = `${PAD_X},${SVG_HEIGHT - PAD_Y} ${polylinePoints} ${
    points[points.length - 1].x
  },${SVG_HEIGHT - PAD_Y}`;

  return (
    <div className="flex flex-col gap-2">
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

      <svg
        data-testid="elo-sparkline"
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        role="img"
        aria-label={`Biểu đồ ELO từ ${minVal} đến ${maxVal}, hiện tại ${currentElo}`}
        className="h-32 w-full rounded-md border border-border-subtle bg-subtle/40"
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
          fill="var(--ca-brand-primary)"
          fillOpacity="0.12"
        />
        <polyline
          fill="none"
          stroke="var(--ca-brand-primary)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polylinePoints}
        />
        {points.map((pt, index) => (
          <circle
            key={`${pt.x}-${pt.y}-${index}`}
            cx={pt.x}
            cy={pt.y}
            r={index === points.length - 1 ? 4 : 2.5}
            fill={index === points.length - 1 ? 'var(--ca-accent-warning)' : 'var(--ca-brand-primary)'}
            stroke="var(--ca-bg-surface)"
            strokeWidth="1.5"
          />
        ))}
      </svg>
    </div>
  );
}
