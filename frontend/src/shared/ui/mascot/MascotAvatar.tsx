import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  avatarFrame,
  createAnimator,
  pointerGaze,
  type AvatarDefinition,
  type AvatarMood,
  type AvatarState,
  type AvatarStateDefinition,
} from 'open-bot-avatar';
import orbJson from './orb.json';
import { DEFAULT_EYE_COLOR, DEFAULT_RIBBON_COLOR, NEON_CITRUS_GRADIENT, type BodyGradient } from './palette.ts';
import { VIEW_SPAN, paintGradientFrame } from './paintGradient.ts';
import { renderGradientAvatarSvg } from './renderSvg.ts';

export const ORB_DEFINITION: AvatarDefinition = orbJson as AvatarDefinition;

export interface MascotAvatarProps {
  /** Avatar geometry definition (defaults to the strictly validated Neon Citrus Orb). */
  definition?: AvatarDefinition;
  /** Square display size in pixels or any CSS length. Defaults to 96. */
  size?: number | string;
  /** Bot activity state: idle | thinking | working | waiting | blocked | done (or custom state). */
  state?: AvatarState | AvatarStateDefinition;
  /** Emotional expression layered on top of any state. */
  mood?: AvatarMood;
  /** Multi-stop linear gradient across the orb body and state marks. */
  gradient?: BodyGradient;
  /** Eye color hex. Defaults to #151515. */
  eyeColor?: string;
  /** Base hex color passed to open-bot-avatar for orbiting ribbons. Defaults to #12B5A6. */
  ribbonColor?: string;
  /** Inferred 3D disc depth, 0 (flat) to 14. Defaults to 6. */
  depth?: number;
  /** Track the mouse, pen or finger across the viewport. */
  followPointer?: boolean;
  /** Fixed look direction (-1..1 per axis). Wins over followPointer. */
  lookAt?: { x: number; y: number } | null;
  /** Freeze the current gaze direction. */
  holdGaze?: boolean;
  /** Extra rotation in radians on top of the resting angle. */
  view?: { yaw: number; pitch: number };
  /** true | false | 'system' (default: respects prefers-reduced-motion). */
  reducedMotion?: boolean | 'system';
  /** Render a static standalone SVG with gradient (no animation loop). */
  still?: boolean;
  /** Animation timestamp (seconds) when still is true. Defaults to 0. */
  time?: number;
  /** Accessible label. Defaults to definition.name; "" marks the avatar decorative. */
  label?: string;
  className?: string;
  style?: CSSProperties;
}

// Shared module-level pointer tracker so multiple avatars use a single listener.
let pointerSubscribers = 0;
let lastPointer: { x: number; y: number } | null = null;

function handlePointerMove(e: PointerEvent) {
  lastPointer = { x: e.clientX, y: e.clientY };
}

function handlePointerLeave() {
  lastPointer = null;
}

function retainPointerListener() {
  if (typeof window === 'undefined') return;
  if (pointerSubscribers === 0) {
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerleave', handlePointerLeave);
  }
  pointerSubscribers++;
}

function releasePointerListener() {
  if (typeof window === 'undefined') return;
  pointerSubscribers = Math.max(0, pointerSubscribers - 1);
  if (pointerSubscribers === 0) {
    window.removeEventListener('pointermove', handlePointerMove);
    document.removeEventListener('pointerleave', handlePointerLeave);
    lastPointer = null;
  }
}

function useSystemReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

/**
 * Interactive React + TypeScript mascot powered by `open-bot-avatar` with a
 * seamless multi-stop gradient renderer (Canvas 2D live + standalone static SVG).
 */
export function MascotAvatar({
  definition = ORB_DEFINITION,
  size = 96,
  state = 'idle',
  mood = 'neutral',
  gradient = NEON_CITRUS_GRADIENT,
  eyeColor = DEFAULT_EYE_COLOR,
  ribbonColor = DEFAULT_RIBBON_COLOR,
  depth = 6,
  followPointer = false,
  lookAt = null,
  holdGaze = false,
  view,
  reducedMotion = 'system',
  still = false,
  time = 0,
  label,
  className,
  style,
}: MascotAvatarProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scratchRef = useRef<HTMLCanvasElement | null>(null);
  const systemReduced = useSystemReducedMotion();
  const effectiveReduced = reducedMotion === 'system' ? systemReduced : reducedMotion;

  const eyeOrigin = useMemo(
    () => ({ x: definition.eyes.x / 100, y: definition.eyes.y / 100 }),
    [definition.eyes.x, definition.eyes.y],
  );

  const latestRef = useRef({
    definition,
    state,
    mood,
    gradient,
    eyeColor,
    ribbonColor,
    depth,
    followPointer,
    lookAt,
    holdGaze,
    view,
    reducedMotion: effectiveReduced,
    eyeOrigin,
  });
  latestRef.current = {
    definition,
    state,
    mood,
    gradient,
    eyeColor,
    ribbonColor,
    depth,
    followPointer,
    lookAt,
    holdGaze,
    view,
    reducedMotion: effectiveReduced,
    eyeOrigin,
  };

  // Static SVG mode — pure memoized markup, zero RAF overhead.
  const staticSvg = useMemo(() => {
    if (!still) return '';
    return renderGradientAvatarSvg(definition, {
      gradient,
      ribbonColor,
      eyeColor,
      depth,
      state,
      mood,
      time,
      view,
      gaze: lookAt ?? undefined,
      reducedMotion: true,
      label: '',
    });
  }, [still, definition, gradient, ribbonColor, eyeColor, depth, state, mood, time, view, lookAt]);

  useEffect(() => {
    if (still || !followPointer) return;
    retainPointerListener();
    return () => releasePointerListener();
  }, [still, followPointer]);

  useEffect(() => {
    if (still) return;
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const animator = createAnimator();
    if (!scratchRef.current) scratchRef.current = document.createElement('canvas');

    let rafId = 0;
    let visible = true;
    let boxWidth = host.getBoundingClientRect().width || (typeof size === 'number' ? size : 96);
    let lastDpr = window.devicePixelRatio || 1;
    let startTime = performance.now();

    const syncSize = () => {
      const rect = host.getBoundingClientRect();
      if (rect.width > 0) boxWidth = rect.width;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      lastDpr = dpr;
      const targetPx = Math.max(1, Math.round(boxWidth * (VIEW_SPAN / 100) * dpr));
      if (canvas.width !== targetPx || canvas.height !== targetPx) {
        canvas.width = targetPx;
        canvas.height = targetPx;
      }
    };

    syncSize();

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => syncSize()) : null;
    ro?.observe(host);

    const draw = (now: number) => {
      const cfg = latestRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      if (dpr !== lastDpr) syncSize();

      const rect = host.getBoundingClientRect();
      const target = cfg.lookAt
        ? cfg.lookAt
        : cfg.followPointer && lastPointer && rect.width > 0
          ? pointerGaze(lastPointer, rect, cfg.eyeOrigin)
          : null;

      const step = animator.step({
        now,
        state: cfg.state,
        mood: cfg.mood,
        target,
        hold: cfg.holdGaze,
        reducedMotion: cfg.reducedMotion,
      });

      const elapsed = cfg.reducedMotion ? 0 : (now - startTime) / 1000;
      const frame = avatarFrame(cfg.definition, {
        color: cfg.ribbonColor,
        eyeColor: cfg.eyeColor,
        depth: cfg.depth,
        state: cfg.state,
        mood: cfg.mood,
        time: elapsed,
        view: cfg.view,
        gaze: step.gaze,
        stateAge: step.stateAge,
        motionBlend: step.motionBlend,
        reducedMotion: cfg.reducedMotion,
      });

      paintGradientFrame(ctx, frame, {
        size: boxWidth,
        dpr,
        gradient: cfg.gradient,
        scratchCanvas: scratchRef.current ?? undefined,
      });

      if (visible) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const isInView = entries.some((entry) => entry.isIntersecting);
              if (isInView && !visible) {
                visible = true;
                rafId = window.requestAnimationFrame(draw);
              } else if (!isInView && visible) {
                visible = false;
                window.cancelAnimationFrame(rafId);
                rafId = 0;
              }
            },
            { rootMargin: '80px' },
          )
        : null;
    io?.observe(host);

    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      io?.disconnect();
      animator.reset();
      canvas.width = 0;
      canvas.height = 0;
      if (scratchRef.current) {
        scratchRef.current.width = 0;
        scratchRef.current.height = 0;
      }
    };
  }, [still, size]);

  const effectiveLabel = label !== undefined ? label : definition.name;
  const isDecorative = effectiveLabel === '';
  const containerStyle: CSSProperties = {
    position: 'relative',
    width: typeof size === 'number' ? `${size}px` : size,
    height: typeof size === 'number' ? `${size}px` : size,
    aspectRatio: '1 / 1',
    flexShrink: 0,
    ...style,
  };

  if (still) {
    return (
      <div
        ref={hostRef}
        className={className}
        style={containerStyle}
        role={isDecorative ? undefined : 'img'}
        aria-label={isDecorative ? undefined : effectiveLabel}
        aria-hidden={isDecorative ? true : undefined}
        dangerouslySetInnerHTML={{ __html: staticSvg }}
      />
    );
  }

  return (
    <div
      ref={hostRef}
      className={className}
      style={containerStyle}
      role={isDecorative ? undefined : 'img'}
      aria-label={isDecorative ? undefined : effectiveLabel}
      aria-hidden={isDecorative ? true : undefined}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: '-25%',
          top: '-25%',
          width: '150%',
          height: '150%',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}
