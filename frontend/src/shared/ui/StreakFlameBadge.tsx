// Lucian UX/UI Prompt #379 · MIT License (c) 2026 Seokwoooo
import { useEffect, useId, useRef } from 'react';
import { cn } from '@/shared/lib/cn';

export interface StreakFlameBadgeProps {
  count: number;
  active?: boolean;
  doneDays?: number;
  size?: number;
  className?: string;
}

interface FlameLayerConfig {
  className: string;
  gradientSuffix: 'o' | 'm' | 'c';
  w: number;
  h: number;
  ph: number;
  sw: number;
}

const FLAME_LAYERS: readonly FlameLayerConfig[] = [
  { className: 'u379-fo', gradientSuffix: 'o', w: 40, h: 126, ph: 0, sw: 1 },
  { className: 'u379-fm', gradientSuffix: 'm', w: 28, h: 88, ph: 1.7, sw: 0.8 },
  { className: 'u379-fc', gradientSuffix: 'c', w: 15, h: 48, ph: 3.1, sw: 0.55 },
];

const FLAME_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [0.05, 0.6],
  [0.19, 0.96],
  [0.37, 1],
  [0.55, 0.8],
  [0.71, 0.52],
  [0.85, 0.26],
];

const CX = 60;
const BASE = 138;
const SPARK_COUNT = 7;

function buildFlamePath(layer: FlameLayerConfig, t: number): string {
  const sway = (f: number) =>
    (Math.sin(t * 1.7 + layer.ph) * 0.6 + Math.sin(t * 2.9 + layer.ph * 2) * 0.4) *
    layer.h *
    0.13 *
    layer.sw *
    Math.pow(f, 1.5);

  const right: Array<[number, number]> = [];
  const left: Array<[number, number]> = [];

  for (const [f, widthFactor] of FLAME_PROFILE) {
    const y = BASE - f * layer.h;
    const x = widthFactor * layer.w;
    const s0 = sway(f);
    right.push([CX + x + s0 + Math.sin(t * 6.1 + f * 7 + layer.ph) * layer.w * 0.07 * f, y]);
    left.unshift([CX - x + s0 - Math.sin(t * 5.3 + f * 6 + layer.ph + 2) * layer.w * 0.07 * f, y]);
  }

  const tip: [number, number] = [
    CX + sway(1) + Math.sin(t * 4.3 + layer.ph) * layer.w * 0.12,
    BASE - layer.h * (1 + Math.sin(t * 5.2 + layer.ph) * 0.035),
  ];

  const points: Array<[number, number]> = [[CX, BASE], ...right, tip, tip, ...left];
  const n = points.length;
  let d = `M${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i += 1) {
    const a = points[(i - 1 + n) % n];
    const b = points[i];
    const c = points[(i + 1) % n];
    const e = points[(i + 2) % n];
    d +=
      ` C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (c[1] - a[1]) / 6).toFixed(1)}` +
      ` ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)} ${(c[1] - (e[1] - b[1]) / 6).toFixed(1)}` +
      ` ${c[0].toFixed(1)} ${c[1].toFixed(1)}`;
  }
  return `${d}Z`;
}

const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);

/**
 * Compact 3-layer organic SVG streak flame badge (`fire_{number}`) ported from Lucian Prompt #379.
 * Localized warm glow activates only when `count > 0` and stays muted/static at `0` or reduced motion.
 */
export function StreakFlameBadge({
  count,
  active = count > 0,
  doneDays,
  size = 34,
  className,
}: StreakFlameBadgeProps) {
  const uid = useId().replace(/:/g, '');
  const rootRef = useRef<HTMLDivElement>(null);
  const outerRef = useRef<SVGPathElement>(null);
  const midRef = useRef<SVGPathElement>(null);
  const coreRef = useRef<SVGPathElement>(null);
  const sparkGroupRef = useRef<SVGGElement>(null);
  const resolvedDoneDays = Math.min(7, Math.max(0, doneDays ?? count));
  const flameScale = active ? Number((0.84 + resolvedDoneDays * 0.035).toFixed(3)) : 1;

  useEffect(() => {
    const paths = [outerRef.current, midRef.current, coreRef.current];
    if (paths.some((node) => !node)) return;

    const applyFrame = (t: number) => {
      FLAME_LAYERS.forEach((layer, idx) => {
        paths[idx]?.setAttribute('d', buildFlamePath(layer, t));
      });
    };

    applyFrame(0);

    const sparkGroup = sparkGroupRef.current;
    const sparks = sparkGroup
      ? Array.from(sparkGroup.querySelectorAll('circle')).map((el) => ({
          el,
          t0: -1,
          life: 1000,
          x: CX,
          dx: 0,
          r: 1.4,
        }))
      : [];

    if (!active || isJsdom) {
      sparks.forEach((spark) => {
        spark.el.setAttribute('r', '0');
      });
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) {
      sparks.forEach((spark) => {
        spark.el.setAttribute('r', '0');
      });
      return;
    }

    let visible = true;
    let rafId = 0;
    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined' && rootRef.current) {
      observer = new IntersectionObserver((entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      });
      observer.observe(rootRef.current);
    }

    const activeSparks = Math.min(SPARK_COUNT, 2 + Math.round(resolvedDoneDays * 0.7));

    const tick = (now: number) => {
      if (visible) {
        applyFrame(now / 1000);
        sparks.forEach((spark, index) => {
          const enabled = index < activeSparks;
          if (spark.t0 < 0 || now - spark.t0 > spark.life) {
            if (!enabled) {
              spark.el.setAttribute('r', '0');
              spark.t0 = -1;
              return;
            }
            spark.t0 = now + Math.random() * 600;
            spark.life = 900 + Math.random() * 700;
            spark.x = CX + (Math.random() - 0.5) * 30;
            spark.dx = (Math.random() - 0.5) * 30;
            spark.r = 1.4 + Math.random() * 2;
          }
          const q = (now - spark.t0) / spark.life;
          if (q < 0) {
            spark.el.setAttribute('r', '0');
            return;
          }
          spark.el.setAttribute('cx', (spark.x + spark.dx * q + Math.sin(q * 9 + index) * 3).toFixed(1));
          spark.el.setAttribute('cy', (BASE - 70 - q * 72).toFixed(1));
          spark.el.setAttribute('r', (spark.r * (1 - q)).toFixed(2));
          spark.el.setAttribute('opacity', (1 - q).toFixed(2));
        });
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [active, resolvedDoneDays]);

  const height = Math.round((size * 144) / 120);

  return (
    <div
      ref={rootRef}
      data-active={active ? 'true' : 'false'}
      data-done-days={resolvedDoneDays}
      aria-label={`Chuỗi ${count} ngày liên tiếp`}
      className={cn('u379-badge', active && 'is-active', className)}
      style={{ width: size, height }}
    >
      {active ? <span className="u379-badge-glow" aria-hidden="true" /> : null}
      <span
        className="u379-fl-wrap relative z-[1]"
        style={{ transform: `scale(${flameScale})` }}
      >
        <svg
          viewBox="0 0 120 144"
          width={size}
          height={height}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="overflow-visible"
        >
        <defs>
          <linearGradient id={`${uid}-o`} x1="0" y1="1" x2="0" y2="0">
            {active ? (
              <>
                <stop offset="0" stopColor="#FF7A1A" />
                <stop offset="0.55" stopColor="#F5462A" />
                <stop offset="1" stopColor="#D9262B" />
              </>
            ) : (
              <>
                <stop offset="0" stopColor="#475569" />
                <stop offset="1" stopColor="#64748B" />
              </>
            )}
          </linearGradient>
          <linearGradient id={`${uid}-m`} x1="0" y1="1" x2="0" y2="0">
            {active ? (
              <>
                <stop offset="0" stopColor="#FFC24A" />
                <stop offset="1" stopColor="#FF8A1F" />
              </>
            ) : (
              <>
                <stop offset="0" stopColor="#64748B" />
                <stop offset="1" stopColor="#94A3B8" />
              </>
            )}
          </linearGradient>
          <linearGradient id={`${uid}-c`} x1="0" y1="1" x2="0" y2="0">
            {active ? (
              <>
                <stop offset="0" stopColor="#FFFBEA" />
                <stop offset="1" stopColor="#FFE27A" />
              </>
            ) : (
              <>
                <stop offset="0" stopColor="#CBD5E1" />
                <stop offset="1" stopColor="#E2E8F0" />
              </>
            )}
          </linearGradient>
        </defs>
        <g ref={sparkGroupRef} className="u379-sp">
          {Array.from({ length: SPARK_COUNT }).map((_, index) => (
            <circle key={index} r="0" />
          ))}
        </g>
        <path
          ref={outerRef}
          className={active ? 'u379-fo' : undefined}
          d={buildFlamePath(FLAME_LAYERS[0], 0)}
          fill={`url(#${uid}-o)`}
        />
        <path
          ref={midRef}
          className="u379-fm"
          d={buildFlamePath(FLAME_LAYERS[1], 0)}
          fill={`url(#${uid}-m)`}
        />
        <path
          ref={coreRef}
          className="u379-fc"
          d={buildFlamePath(FLAME_LAYERS[2], 0)}
          fill={`url(#${uid}-c)`}
        />
        </svg>
      </span>

      <span className="absolute -bottom-0.5 -right-1 z-[2] flex min-w-[18px] items-center justify-center rounded-full border-2 border-subtle bg-ink-primary px-1 font-mono text-[10px] font-bold leading-[14px] tabular-nums text-app">
        {count}
      </span>
    </div>
  );
}
