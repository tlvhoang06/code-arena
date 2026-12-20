import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';

export interface EloSegmentedRingProps {
  elo: number;
  progress: number;
  segments?: number;
  size?: number;
  children: ReactNode;
  className?: string;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number
) {
  const start = polarToCartesian(cx, cy, r, startDeg);
  const end = polarToCartesian(cx, cy, r, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

/**
 * Horseshoe open-bottom segmented ELO progress arc fixed to `--ca-accent` across all tiers.
 * Keeps center children interactive while the SVG arc remains `pointer-events-none`.
 */
export function EloSegmentedRing({
  elo,
  progress,
  segments = 8,
  size = 204,
  children,
  className,
}: EloSegmentedRingProps) {
  const clampedProgress = Math.max(0, Math.min(1, progress));
  const safeSegments = Math.max(1, Math.round(segments));
  const cx = 100;
  const cy = 100;
  const radius = 84;
  const startOffset = 132;
  const totalSweep = 276;
  const gapDeg = 4.5;
  const segSweep = (totalSweep - (safeSegments - 1) * gapDeg) / safeSegments;
  const formattedElo = elo.toLocaleString('en-US');

  return (
    <div
      className={cn('relative flex shrink-0 items-center justify-center select-none', className)}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 200 200"
        className="pointer-events-none h-full w-full"
        aria-label={`Tiến trình ELO: ${formattedElo}`}
      >
        {Array.from({ length: safeSegments }).map((_, index) => {
          const segStart = startOffset + index * (segSweep + gapDeg);
          const segEnd = segStart + segSweep;
          const fillRatio = Math.max(0, Math.min(1, clampedProgress * safeSegments - index));

          return (
            <g key={index}>
              <path
                d={describeArc(cx, cy, radius, segStart, segEnd)}
                fill="none"
                stroke="var(--ca-border-muted)"
                strokeWidth="8.5"
                strokeLinecap="butt"
              />
              {fillRatio > 0 ? (
                <path
                  d={describeArc(cx, cy, radius, segStart, segStart + segSweep * fillRatio)}
                  fill="none"
                  stroke="var(--ca-accent)"
                  strokeWidth="8.5"
                  strokeLinecap="butt"
                />
              ) : null}
            </g>
          );
        })}
      </svg>

      <div className="absolute inset-0 flex items-center justify-center">{children}</div>

      <div
        aria-label={`ELO ${elo}`}
        className="absolute -bottom-0.5 flex items-baseline gap-1 rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 font-mono text-xs tabular-nums"
      >
        <span className="font-bold text-ink-primary">{formattedElo}</span>
        <span className="text-[10px] font-semibold tracking-wider text-ink-muted">ELO</span>
      </div>
    </div>
  );
}
