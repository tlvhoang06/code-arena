// Adapted from Lucian UX/UI Prompt #226 · MIT License (c) 2026 Seokwoooo
import * as React from 'react';
import { cn } from '@/shared/lib/cn';

export interface GridBeamBackdropProps extends React.HTMLAttributes<HTMLDivElement> {
  cellSize?: number;
  showBeams?: boolean;
  showSpotlight?: boolean;
}

interface Beam {
  vertical: boolean;
  line: number;
  pos: number;
  dir: 1 | -1;
  speed: number;
  len: number;
  rgb: string;
}

const FALLBACK_RGB: [string, string] = ['34, 197, 94', '6, 182, 212'];

function cssColorToRgbTuple(raw: string, fallback: string): string {
  const value = raw.trim();
  if (!value) {
    return fallback;
  }
  if (value.startsWith('#') && (value.length === 7 || value.length === 4)) {
    const hex =
      value.length === 4
        ? value
            .slice(1)
            .split('')
            .map((ch) => ch + ch)
            .join('')
        : value.slice(1);
    const num = Number.parseInt(hex, 16);
    if (!Number.isNaN(num)) {
      return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
    }
  }
  const rgbMatch = value.match(/rgba?\(\s*(\d+)\s*[,\s]\s*(\d+)\s*[,\s]\s*(\d+)/i);
  if (rgbMatch) {
    return `${rgbMatch[1]}, ${rgbMatch[2]}, ${rgbMatch[3]}`;
  }
  return fallback;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Fluid arena grid backdrop with pointer spotlight and orthogonal canvas light beams.
 */
export function GridBeamBackdrop({
  children,
  className,
  cellSize = 36,
  showBeams = true,
  showSpotlight = true,
  onPointerMove,
  onPointerLeave,
  ...props
}: GridBeamBackdropProps) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const pointerPosRef = React.useRef({ x: -240, y: -240 });

  React.useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas || !showBeams) {
      return;
    }

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) {
      return;
    }

    const styles = getComputedStyle(root);
    const palette: [string, string] = [
      cssColorToRgbTuple(styles.getPropertyValue('--ca-brand'), FALLBACK_RGB[0]),
      cssColorToRgbTuple(styles.getPropertyValue('--ca-info'), FALLBACK_RGB[1]),
    ];

    let width = Math.max(root.clientWidth, 320);
    let height = Math.max(root.clientHeight, 200);
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    const syncCanvasSize = () => {
      width = Math.max(root.clientWidth, 320);
      height = Math.max(root.clientHeight, 200);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncCanvasSize();

    let beams: Beam[] = [];
    const spawn = () => {
      const vertical = Math.random() < 0.5;
      const span = vertical ? width : height;
      const tracks = Math.max(2, Math.floor(span / cellSize));
      const line = (1 + Math.floor(Math.random() * Math.max(1, tracks - 1))) * cellSize - 1;
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const limit = vertical ? height : width;
      beams.push({
        vertical,
        line,
        pos: dir > 0 ? -64 : limit + 64,
        dir,
        speed: 95 + Math.random() * 85,
        len: 48 + Math.random() * 44,
        rgb: palette[beams.length % 2],
      });
    };

    const draw = () => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      for (const b of beams) {
        const x0 = b.vertical ? b.line : b.pos - b.dir * b.len;
        const y0 = b.vertical ? b.pos - b.dir * b.len : b.line;
        const x1 = b.vertical ? b.line : b.pos;
        const y1 = b.vertical ? b.pos : b.line;

        const grad = ctx.createLinearGradient(x0, y0, x1, y1);
        grad.addColorStop(0, `rgba(${b.rgb}, 0)`);
        grad.addColorStop(1, `rgba(${b.rgb}, 0.85)`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x0 + 0.5, y0 + 0.5);
        ctx.lineTo(x1 + 0.5, y1 + 0.5);
        ctx.stroke();

        ctx.fillStyle = `rgba(${b.rgb}, 1)`;
        ctx.beginPath();
        ctx.arc(x1 + 0.5, y1 + 0.5, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    for (let i = 0; i < 4; i += 1) {
      spawn();
      const b = beams[i];
      b.pos = (b.vertical ? height : width) * (0.2 + i * 0.18);
    }
    draw();

    const reduced = prefersReducedMotion();
    let rafId = 0;
    let visible = true;
    let lastTime = performance.now();
    let spawnAcc = 0;

    const frame = (now: number) => {
      rafId = 0;
      if (!visible || reduced) {
        return;
      }
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      spawnAcc += dt;
      if (spawnAcc > 0.45 && beams.length < 8) {
        spawnAcc = 0;
        spawn();
      }

      for (const b of beams) {
        b.pos += b.dir * b.speed * dt;
      }
      beams = beams.filter((b) => {
        const limit = (b.vertical ? height : width) + 72;
        return b.dir > 0 ? b.pos < limit : b.pos > -72;
      });
      draw();
      rafId = window.requestAnimationFrame(frame);
    };

    const startLoop = () => {
      if (!rafId && visible && !reduced) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(frame);
      }
    };

    startLoop();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            syncCanvasSize();
            draw();
          })
        : null;
    resizeObserver?.observe(root);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entries) => {
            visible = entries[0]?.isIntersecting ?? true;
            if (visible) {
              startLoop();
            } else if (rafId) {
              window.cancelAnimationFrame(rafId);
              rafId = 0;
            }
          })
        : null;
    intersectionObserver?.observe(root);

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
    };
  }, [cellSize, showBeams]);

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (showSpotlight && rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      const x = Math.round(event.clientX - rect.left);
      const y = Math.round(event.clientY - rect.top);
      pointerPosRef.current = { x, y };
      rootRef.current.style.setProperty('--mx', `${x}px`);
      rootRef.current.style.setProperty('--my', `${y}px`);
    }
    onPointerMove?.(event);
  };

  const handlePointerLeave = (event: React.PointerEvent<HTMLDivElement>) => {
    if (showSpotlight && rootRef.current) {
      pointerPosRef.current = { x: -240, y: -240 };
      rootRef.current.style.setProperty('--mx', '-240px');
      rootRef.current.style.setProperty('--my', '-240px');
    }
    onPointerLeave?.(event);
  };

  const gridStyle: React.CSSProperties = {
    backgroundSize: `${cellSize}px ${cellSize}px`,
  };

  return (
    <div
      ref={rootRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        'relative w-full overflow-hidden rounded-lg border border-border-subtle bg-subtle',
        className
      )}
      {...props}
    >
      <div
        aria-hidden="true"
        style={gridStyle}
        className="ca-grid-base pointer-events-none absolute inset-0"
      />
      {showSpotlight ? (
        <div
          aria-hidden="true"
          style={gridStyle}
          className="ca-grid-spotlight pointer-events-none absolute inset-0"
        />
      ) : null}
      {showBeams ? (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full"
        />
      ) : null}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
