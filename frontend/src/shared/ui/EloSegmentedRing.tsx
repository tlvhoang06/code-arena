import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { OdometerNumber } from './OdometerNumber';

export interface EloSegmentedRingProps {
  elo: number;
  progress: number;
  segments?: number;
  size?: number;
  children: ReactNode;
  className?: string;
}

const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);
const RING_FILL_DURATION_MS = 950;

function prefersReducedMotion(): boolean {
  return (
    isJsdom ||
    (typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  );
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
 * Sweeps clockwise on entry/update and pairs with a hover-retriggerable odometer ELO pill.
 */
export function EloSegmentedRing({
  elo,
  progress,
  segments = 8,
  size = 220,
  children,
  className,
}: EloSegmentedRingProps) {
  const clampedProgress = Math.max(0, Math.min(1, progress));
  const [displayProgress, setDisplayProgress] = useState<number>(() =>
    prefersReducedMotion() ? clampedProgress : 0
  );
  const currentProgressRef = useRef<number>(prefersReducedMotion() ? clampedProgress : 0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      currentProgressRef.current = clampedProgress;
      setDisplayProgress(clampedProgress);
      return;
    }

    const from = currentProgressRef.current;
    const to = clampedProgress;
    if (Math.abs(to - from) < 0.001) {
      currentProgressRef.current = to;
      setDisplayProgress(to);
      return;
    }

    let rafId = 0;
    let startTime: number | null = null;

    const tick = (now: number) => {
      if (startTime === null) {
        startTime = now;
      }
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / RING_FILL_DURATION_MS);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (to - from) * eased;
      currentProgressRef.current = next;
      setDisplayProgress(next);

      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentProgressRef.current = to;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [clampedProgress]);

  const safeSegments = Math.max(1, Math.round(segments));
  const cx = 100;
  const cy = 100;
  const radius = 87;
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
        data-target-progress={clampedProgress.toFixed(3)}
      >
        {Array.from({ length: safeSegments }).map((_, index) => {
          const segStart = startOffset + index * (segSweep + gapDeg);
          const segEnd = segStart + segSweep;
          const fillRatio = Math.max(0, Math.min(1, displayProgress * safeSegments - index));

          return (
            <g key={index}>
              <path
                d={describeArc(cx, cy, radius, segStart, segEnd)}
                fill="none"
                stroke="var(--ca-border-muted)"
                strokeWidth="8.5"
                strokeLinecap="butt"
              />
              {fillRatio > 0.002 ? (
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

      <div className="absolute -bottom-0.5 flex items-center rounded-full border border-border-subtle bg-surface px-2.5 py-0.5">
        <OdometerNumber
          value={elo}
          ariaLabel={`ELO ${elo}`}
          cellHeight={16}
          suffix="ELO"
          className="cursor-default gap-1 font-mono text-xs font-bold text-ink-primary ca-tabular"
          suffixClassName="text-[10px] font-semibold tracking-wider text-ink-muted"
        />
      </div>
    </div>
  );
}
