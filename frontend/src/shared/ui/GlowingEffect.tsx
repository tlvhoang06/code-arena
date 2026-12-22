"use client";

import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { animate } from 'framer-motion';
import { cn } from '@/shared/lib/cn';

export interface GlowingEffectProps {
  blur?: number;
  inactiveZone?: number;
  proximity?: number;
  spread?: number;
  variant?: 'default' | 'white';
  glow?: boolean;
  className?: string;
  disabled?: boolean;
  movementDuration?: number;
  borderWidth?: number;
  /** Keep a subtle resting border glow visible even without hover/pointer proximity. */
  alwaysVisible?: boolean;
  /** Initial resting light angle (degrees) when `alwaysVisible` is true. */
  restingAngle?: number;
  /** Resting `--active` opacity (0..1) when `alwaysVisible` is true. */
  ambientOpacity?: number;
  /** Render the glow pseudo-element flush inside (`after:inset-0`) for `overflow-clip` cards. */
  insetBorder?: boolean;
  /** CSS color for the single-color `variant="white"` glow at rest. */
  glowColor?: string;
  /** CSS color smoothly applied only while the pointer is strictly inside the card bounds. */
  hoverGlowColor?: string;
  /** Add a subtle blurred outer bloom underneath the crisp 1px core arc (`variant="white"`). */
  bloom?: boolean;
}

function clampOpacity(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function usePrefersReducedMotion(): boolean {
  const [prefersReduced, setPrefersReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReduced(event.matches);
    };

    setPrefersReduced(mediaQuery.matches);

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => {
        mediaQuery.removeEventListener('change', handleChange);
      };
    }

    return undefined;
  }, []);

  return prefersReduced;
}

/* Adapted from Aceternity UI GlowingEffect — reuses framer-motion and CodeArena --ca-* tokens. */
const GlowingEffect = memo(
  ({
    blur = 0,
    inactiveZone = 0.7,
    proximity = 0,
    spread = 20,
    variant = 'default',
    glow = false,
    className,
    movementDuration = 2,
    borderWidth = 1,
    disabled = true,
    alwaysVisible = false,
    restingAngle = 315,
    ambientOpacity = 0.48,
    insetBorder = false,
    glowColor,
    hoverGlowColor,
    bloom = true,
  }: GlowingEffectProps) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const lastPosition = useRef({ x: 0, y: 0 });
    const animationFrameRef = useRef<number>(0);
    const animationControlsRef = useRef<{ stop: () => void } | null>(null);
    const prefersReducedMotion = usePrefersReducedMotion();

    const clampedAmbientOpacity = clampOpacity(ambientOpacity);
    const restingActiveValue = alwaysVisible ? String(clampedAmbientOpacity) : '0';
    const restingStartValue = alwaysVisible ? String(restingAngle) : '0';
    const resolvedRestingColor = glowColor ?? 'var(--ca-glow-white-spot)';

    const handleMove = useCallback(
      (e?: MouseEvent | { x: number; y: number }) => {
        if (!containerRef.current) return;

        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
        }

        animationFrameRef.current = requestAnimationFrame(() => {
          const element = containerRef.current;
          if (!element) return;

          const { left, top, width, height } = element.getBoundingClientRect();
          const mouseX =
            (e ? ('clientX' in e ? e.clientX : e.x) : undefined) ?? lastPosition.current.x;
          const mouseY =
            (e ? ('clientY' in e ? e.clientY : e.y) : undefined) ?? lastPosition.current.y;

          if (e) {
            lastPosition.current = { x: mouseX, y: mouseY };
          }

          const isInside =
            mouseX >= left &&
            mouseX <= left + width &&
            mouseY >= top &&
            mouseY <= top + height;

          element.style.setProperty(
            '--glow-current',
            isInside && hoverGlowColor ? hoverGlowColor : resolvedRestingColor
          );
          element.dataset.glowHovered = isInside ? 'true' : 'false';

          const center = [left + width * 0.5, top + height * 0.5];
          const distanceFromCenter = Math.hypot(mouseX - center[0], mouseY - center[1]);
          const inactiveRadius = 0.5 * Math.min(width, height) * inactiveZone;

          if (inactiveZone > 0 && distanceFromCenter < inactiveRadius) {
            element.style.setProperty('--active', isInside ? '1' : restingActiveValue);
            return;
          }

          const isActive =
            isInside ||
            (proximity > 0 &&
              mouseX > left - proximity &&
              mouseX < left + width + proximity &&
              mouseY > top - proximity &&
              mouseY < top + height + proximity);

          element.style.setProperty('--active', isActive ? '1' : restingActiveValue);

          if (!isActive) return;

          const currentAngle = parseFloat(element.style.getPropertyValue('--start')) || 0;
          const targetAngle =
            (180 * Math.atan2(mouseY - center[1], mouseX - center[0])) / Math.PI + 90;

          const angleDiff = ((targetAngle - currentAngle + 180) % 360) - 180;
          const newAngle = currentAngle + angleDiff;

          animationControlsRef.current?.stop();
          animationControlsRef.current = animate(currentAngle, newAngle, {
            duration: movementDuration,
            ease: [0.16, 1, 0.3, 1],
            onUpdate: (value) => {
              element.style.setProperty('--start', String(value));
            },
          });
        });
      },
      [inactiveZone, proximity, movementDuration, restingActiveValue, hoverGlowColor, resolvedRestingColor]
    );

    useEffect(() => {
      const element = containerRef.current;
      if (element) {
        element.style.setProperty('--start', restingStartValue);
        element.style.setProperty('--active', restingActiveValue);
        element.style.setProperty('--glow-current', resolvedRestingColor);
        element.dataset.glowHovered = 'false';
      }

      if (disabled || prefersReducedMotion) return;

      const handleScroll = () => handleMove();
      const handlePointerMove = (e: PointerEvent) => handleMove(e);
      const handleLeave = () => {
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
        }
        const current = containerRef.current;
        if (!current) return;
        current.style.setProperty('--active', restingActiveValue);
        current.style.setProperty('--glow-current', resolvedRestingColor);
        current.dataset.glowHovered = 'false';
      };

      window.addEventListener('scroll', handleScroll, { passive: true });
      document.body.addEventListener('pointermove', handlePointerMove, {
        passive: true,
      });
      document.documentElement.addEventListener('pointerleave', handleLeave, {
        passive: true,
      });

      return () => {
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
        }
        animationControlsRef.current?.stop();
        animationControlsRef.current = null;
        window.removeEventListener('scroll', handleScroll);
        document.body.removeEventListener('pointermove', handlePointerMove);
        document.documentElement.removeEventListener('pointerleave', handleLeave);
      };
    }, [
      handleMove,
      disabled,
      prefersReducedMotion,
      restingStartValue,
      restingActiveValue,
      resolvedRestingColor,
    ]);

    const showStaticRim = glow && disabled;

    return (
      <>
        <div
          aria-hidden="true"
          data-glow-rim="true"
          className={cn(
            'pointer-events-none absolute hidden rounded-[inherit] border opacity-0 transition-opacity',
            insetBorder ? 'inset-0' : '-inset-px',
            glow && 'opacity-100',
            variant === 'white' && 'border-[var(--ca-glow-white-rim)]',
            showStaticRim && '!block',
            className
          )}
        />
        <div
          ref={containerRef}
          aria-hidden="true"
          data-glow-effect="true"
          data-glow-variant={variant}
          data-glow-always-visible={alwaysVisible ? 'true' : 'false'}
          data-glow-hovered="false"
          style={
            {
              '--blur': `${blur}px`,
              '--spread': spread,
              '--start': restingStartValue,
              '--active': restingActiveValue,
              '--glow-current': resolvedRestingColor,
              '--glowingeffect-border-width': `${borderWidth}px`,
              '--repeating-conic-gradient-times': '5',
              '--gradient':
                variant === 'white'
                  ? resolvedRestingColor
                  : `radial-gradient(circle, #dd7bbb 10%, #dd7bbb00 20%),
                radial-gradient(circle at 40% 40%, #d79f1e 5%, #d79f1e00 15%),
                radial-gradient(circle at 60% 60%, #5a922c 10%, #5a922c00 20%),
                radial-gradient(circle at 40% 60%, #4c7894 10%, #4c789400 20%),
                repeating-conic-gradient(
                  from 236.84deg at 50% 50%,
                  #dd7bbb 0%,
                  #d79f1e calc(25% / var(--repeating-conic-gradient-times)),
                  #5a922c calc(50% / var(--repeating-conic-gradient-times)),
                  #4c7894 calc(75% / var(--repeating-conic-gradient-times)),
                  #dd7bbb calc(100% / var(--repeating-conic-gradient-times))
                )`,
            } as React.CSSProperties
          }
          className={cn(
            'pointer-events-none absolute inset-0 rounded-[inherit] opacity-100 transition-opacity',
            glow && 'opacity-100',
            blur > 0 && 'blur-[var(--blur)]',
            className,
            disabled && '!hidden'
          )}
        >
          <div
            className={cn(
              'glow',
              'rounded-[inherit]',
              'after:content-[""] after:rounded-[inherit] after:absolute',
              insetBorder
                ? 'after:inset-0'
                : 'after:inset-[calc(-1*var(--glowingeffect-border-width))]',
              'after:[border:var(--glowingeffect-border-width)_solid_transparent]',
              variant === 'white'
                ? 'after:[background-color:var(--glow-current)] after:transition-[opacity,background-color] after:duration-300'
                : 'after:[background:var(--gradient)] after:[background-origin:border-box] after:[background-attachment:fixed] after:transition-opacity after:duration-300',
              'after:opacity-[var(--active)]',
              'after:[mask-clip:padding-box,border-box]',
              'after:[mask-composite:intersect]',
              alwaysVisible && variant === 'white'
                ? 'after:[mask-image:linear-gradient(#0000,#0000),conic-gradient(from_calc((var(--start)-var(--spread))*1deg),rgba(255,255,255,0.14)_0deg,#fff_calc(var(--spread)*1deg),rgba(255,255,255,0.14)_calc(var(--spread)*2deg))]'
                : 'after:[mask-image:linear-gradient(#0000,#0000),conic-gradient(from_calc((var(--start)-var(--spread))*1deg),#00000000_0deg,#fff,#00000000_calc(var(--spread)*2deg))]',
              bloom &&
                variant === 'white' &&
                !insetBorder && [
                  'before:content-[""] before:rounded-[inherit] before:absolute before:inset-[-2px]',
                  'before:[border:2px_solid_transparent]',
                  'before:[background-color:var(--glow-current)]',
                  'before:blur-[6px]',
                  'before:opacity-[calc(var(--active)*var(--ca-glow-bloom-opacity,0.55))]',
                  'before:transition-[opacity,background-color] before:duration-300',
                  'before:[mask-clip:padding-box,border-box]',
                  'before:[mask-composite:intersect]',
                  'before:[mask-image:linear-gradient(#0000,#0000),conic-gradient(from_calc((var(--start)-var(--spread))*1deg),#00000000_0deg,#fff_calc(var(--spread)*1deg),#00000000_calc(var(--spread)*2deg))]',
                ]
            )}
          />
        </div>
      </>
    );
  }
);

GlowingEffect.displayName = 'GlowingEffect';

export { GlowingEffect };
