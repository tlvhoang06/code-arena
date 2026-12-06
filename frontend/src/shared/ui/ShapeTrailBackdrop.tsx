// Adapted from Markdown UI Blueprint (shape-trail.md)
import * as React from 'react';
import { cn } from '@/shared/lib/cn';

export interface ShapeTrailBackdropProps extends React.HTMLAttributes<HTMLDivElement> {
  maxShapes?: number;
  minSize?: number;
  maxSize?: number;
  shapeOpacity?: number;
  interactive?: boolean;
}

interface Point {
  x: number;
  y: number;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

interface ShapeParticle {
  x: number;
  y: number;
  size: number;
  rotation: number;
  rotationSpeed: number;
  type: number;
  r: number;
  g: number;
  b: number;
  prevR: number;
  prevG: number;
  prevB: number;
  life: number;
  maxLife: number;
  morphT: number;
  currentPoints: Point[];
  targetPoints: Point[];
}

interface ColorWave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
}

const NUM_POINTS = 48;
const TAU = Math.PI * 2;
const SPAWN_STEP_PX = 8;
const WAVE_SPEED_PX = 150;
const WAVE_BAND_PX = 150;

function distributePolygon(vertices: Point[]): Point[] {
  const count = vertices.length;
  const edgeLengths: number[] = [];
  let totalPerimeter = 0;

  for (let i = 0; i < count; i += 1) {
    const a = vertices[i];
    const b = vertices[(i + 1) % count];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    edgeLengths.push(len);
    totalPerimeter += len;
  }

  const step = totalPerimeter / NUM_POINTS;
  const result: Point[] = [];
  let edgeIdx = 0;
  let edgeProgress = 0;

  for (let i = 0; i < NUM_POINTS; i += 1) {
    let targetDist = i * step;
    while (edgeIdx < count - 1 && edgeProgress + edgeLengths[edgeIdx] < targetDist) {
      edgeProgress += edgeLengths[edgeIdx];
      edgeIdx += 1;
    }
    const edgeLen = edgeLengths[edgeIdx] || 1;
    const t = Math.max(0, Math.min(1, (targetDist - edgeProgress) / edgeLen));
    const a = vertices[edgeIdx];
    const b = vertices[(edgeIdx + 1) % count];
    result.push({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
    });
  }

  return result;
}

function sampleCubicBezier(p0: Point, p1: Point, p2: Point, p3: Point, samples: number): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < samples; i += 1) {
    const t = i / samples;
    const u = 1 - t;
    const tt = t * t;
    const uu = u * u;
    const uuu = uu * u;
    const ttt = tt * t;
    pts.push({
      x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
      y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
    });
  }
  return pts;
}

function buildShapeTable(): Point[][] {
  const half = NUM_POINTS / 2;

  const petal = [
    ...sampleCubicBezier({ x: 0, y: -1 }, { x: 0.9, y: -0.6 }, { x: 0.9, y: 0.6 }, { x: 0, y: 1 }, half),
    ...sampleCubicBezier({ x: 0, y: 1 }, { x: -0.9, y: 0.6 }, { x: -0.9, y: -0.4 }, { x: 0, y: -1 }, half),
  ];

  const triangle = distributePolygon([
    { x: 0, y: -1.1 },
    { x: 1, y: 0.77 },
    { x: -1, y: 0.77 },
  ]);

  const circle: Point[] = Array.from({ length: NUM_POINTS }, (_, i) => {
    const ang = (i / NUM_POINTS) * TAU;
    return { x: Math.cos(ang), y: Math.sin(ang) };
  });

  const chevron = distributePolygon([
    { x: 0, y: -1.1 },
    { x: 0.9, y: 0 },
    { x: 0, y: 0.4 },
    { x: -0.9, y: 0 },
  ]);

  const starburstVerts: Point[] = Array.from({ length: 12 }, (_, i) => {
    const r = i % 2 === 0 ? 1 : 0.45;
    const ang = (i / 12) * TAU - Math.PI / 2;
    return { x: Math.cos(ang) * r, y: Math.sin(ang) * r };
  });
  const starburst = distributePolygon(starburstVerts);

  const square = distributePolygon([
    { x: 0.82, y: -0.82 },
    { x: 0.82, y: 0.82 },
    { x: -0.82, y: 0.82 },
    { x: -0.82, y: -0.82 },
  ]);

  const bolt = distributePolygon([
    { x: -0.165, y: -1 },
    { x: 0.55, y: -0.15 },
    { x: 0.055, y: -0.05 },
    { x: 0.275, y: 1 },
    { x: -0.44, y: 0.1 },
    { x: -0.0275, y: 0.05 },
  ]);

  const teardrop = [
    ...sampleCubicBezier({ x: 0, y: -1 }, { x: 0.6, y: -0.4 }, { x: 0.8, y: 0.3 }, { x: 0, y: 1 }, half),
    ...sampleCubicBezier({ x: 0, y: 1 }, { x: -0.8, y: 0.3 }, { x: -0.6, y: -0.4 }, { x: 0, y: -1 }, half),
  ];

  const hexagon = distributePolygon(
    Array.from({ length: 6 }, (_, i) => {
      const ang = (i / 6) * TAU - Math.PI / 2;
      return { x: Math.cos(ang), y: Math.sin(ang) };
    })
  );

  const pentagon = distributePolygon(
    Array.from({ length: 5 }, (_, i) => {
      const ang = (i / 5) * TAU - Math.PI / 2;
      return { x: Math.cos(ang), y: Math.sin(ang) };
    })
  );

  return [petal, triangle, circle, chevron, starburst, square, bolt, teardrop, hexagon, pentagon];
}

const SHAPE_POINTS = buildShapeTable();

const FALLBACK_PALETTE: RgbColor[] = [
  { r: 34, g: 197, b: 94 },
  { r: 6, g: 182, b: 212 },
  { r: 245, g: 158, b: 11 },
  { r: 148, g: 163, b: 184 },
];

function parseCssColor(raw: string, fallback: RgbColor): RgbColor {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('#') && (trimmed.length === 7 || trimmed.length === 4)) {
    const hex =
      trimmed.length === 4
        ? trimmed
            .slice(1)
            .split('')
            .map((ch) => ch + ch)
            .join('')
        : trimmed.slice(1);
    const num = Number.parseInt(hex, 16);
    if (!Number.isNaN(num)) {
      return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
    }
  }
  const rgbMatch = trimmed.match(/rgba?\(\s*(\d+)\s*[,\s]\s*(\d+)\s*[,\s]\s*(\d+)/i);
  if (rgbMatch) {
    return {
      r: Number(rgbMatch[1]),
      g: Number(rgbMatch[2]),
      b: Number(rgbMatch[3]),
    };
  }
  return fallback;
}

function readThemePalette(el: HTMLElement): { palette: RgbColor[]; isDark: boolean } {
  const styles = getComputedStyle(el);
  const tokens = ['--ca-brand', '--ca-info', '--ca-warning', '--ca-success', '--ca-text-muted'];
  const palette = tokens.map((token, idx) =>
    parseCssColor(styles.getPropertyValue(token), FALLBACK_PALETTE[idx % FALLBACK_PALETTE.length])
  );
  const themeAttr = document.documentElement.getAttribute('data-theme');
  return { palette, isDark: themeAttr !== 'light' };
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function clampChannel(val: number): number {
  return Math.max(0, Math.min(255, Math.round(val)));
}

/**
 * Interactive 48-vertex geometric canvas hero backdrop with morphing, cursor trail, and click waves.
 * Restricted to Landing/Auth views; never mount inside active coding or battle workspaces.
 */
export function ShapeTrailBackdrop({
  children,
  className,
  maxShapes = 160,
  minSize = 18,
  maxSize = 38,
  shapeOpacity = 0.42,
  interactive = true,
  ...props
}: ShapeTrailBackdropProps) {
  const rootRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);

  React.useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas || !interactive || prefersReducedMotion()) {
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

    const cappedMaxShapes = Math.max(10, Math.min(200, maxShapes));
    const safeAlpha = Math.max(0.1, Math.min(1, shapeOpacity));
    let themeData = readThemePalette(root);

    let width = Math.max(root.clientWidth, 320);
    let height = Math.max(root.clientHeight, 220);
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    const syncSize = () => {
      width = Math.max(root.clientWidth, 320);
      height = Math.max(root.clientHeight, 220);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    syncSize();

    const shapes: ShapeParticle[] = [];
    const waves: ColorWave[] = [];
    let lastType = -1;
    let lastColorIdx = -1;
    let lastPointer: Point | null = null;
    let distAccum = 0;
    let smoothSpeed = 0;
    let hoveredShape: ShapeParticle | null = null;
    let burstCount = 5;
    let clickIntensity = 0;
    let burstResetTimer = 0;
    let lastClickedShape: ShapeParticle | null = null;
    let pulseScale = 1;
    let pulseTarget = 1;

    const pickType = (): number => {
      let next = Math.floor(Math.random() * SHAPE_POINTS.length);
      if (next === lastType) {
        next = (next + 1 + Math.floor(Math.random() * (SHAPE_POINTS.length - 1))) % SHAPE_POINTS.length;
      }
      lastType = next;
      return next;
    };

    const pickColor = (): RgbColor => {
      const { palette } = themeData;
      let idx = Math.floor(Math.random() * palette.length);
      if (palette.length > 1 && idx === lastColorIdx) {
        idx = (idx + 1) % palette.length;
      }
      lastColorIdx = idx;
      const base = palette[idx];
      const jitter = () => Math.floor((Math.random() - 0.5) * 20);
      return {
        r: clampChannel(base.r + jitter()),
        g: clampChannel(base.g + jitter()),
        b: clampChannel(base.b + jitter()),
      };
    };

    const diagonalSize = (x: number, y: number): number => {
      const factor = Math.max(0, Math.min(1, (x / width + (1 - y / height)) / 2));
      return minSize + factor * (maxSize - minSize);
    };

    const clonePoints = (pts: Point[]): Point[] => pts.map((p) => ({ x: p.x, y: p.y }));

    const bakeCurrentPoints = (shape: ShapeParticle): Point[] => {
      if (shape.morphT >= 1) return clonePoints(shape.targetPoints);
      const mt = shape.morphT * shape.morphT * (3 - 2 * shape.morphT);
      return shape.currentPoints.map((src, i) => {
        const dst = shape.targetPoints[i];
        return {
          x: src.x + (dst.x - src.x) * mt,
          y: src.y + (dst.y - src.y) * mt,
        };
      });
    };

    const triggerMorph = (shape: ShapeParticle) => {
      shape.currentPoints = bakeCurrentPoints(shape);
      shape.prevR = shape.r;
      shape.prevG = shape.g;
      shape.prevB = shape.b;
      shape.morphT = 0;
      const nextType = pickType();
      const nextColor = pickColor();
      shape.type = nextType;
      shape.targetPoints = SHAPE_POINTS[nextType];
      shape.r = nextColor.r;
      shape.g = nextColor.g;
      shape.b = nextColor.b;
      shape.life = shape.maxLife * 0.07;
      shape.rotationSpeed = (Math.random() - 0.5) * 2;
    };

    const pushColorTowardTheme = (color: RgbColor, steps: number): RgbColor => {
      const target = themeData.isDark ? 255 : 15;
      let { r, g, b } = color;
      const iterations = Math.max(0, Math.round(steps));
      for (let i = 0; i < iterations; i += 1) {
        r += (target - r) * 0.2;
        g += (target - g) * 0.2;
        b += (target - b) * 0.2;
      }
      return { r: clampChannel(r), g: clampChannel(g), b: clampChannel(b) };
    };

    const spawnShape = (x: number, y: number, colorOverride?: RgbColor, ignoreCollision = false) => {
      if (shapes.length >= cappedMaxShapes) {
        shapes.shift();
      }
      const size = diagonalSize(x, y);
      if (!ignoreCollision) {
        for (const existing of shapes) {
          if (Math.hypot(existing.x - x, existing.y - y) < existing.size + size) {
            return;
          }
        }
      }
      const type = pickType();
      const color = colorOverride ?? pickColor();
      shapes.push({
        x,
        y,
        size,
        rotation: Math.random() * TAU,
        rotationSpeed: (Math.random() - 0.5) * 2,
        type,
        r: color.r,
        g: color.g,
        b: color.b,
        prevR: color.r,
        prevG: color.g,
        prevB: color.b,
        life: 0,
        maxLife: 2,
        morphT: 1,
        currentPoints: SHAPE_POINTS[type],
        targetPoints: SHAPE_POINTS[type],
      });
    };

    const findShapeAt = (x: number, y: number): ShapeParticle | null => {
      for (let i = shapes.length - 1; i >= 0; i -= 1) {
        const s = shapes[i];
        if (Math.hypot(s.x - x, s.y - y) < s.size) {
          return s;
        }
      }
      return null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const rect = root.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const underCursor = findShapeAt(x, y);
      if (underCursor) {
        if (underCursor !== hoveredShape) {
          hoveredShape = underCursor;
          triggerMorph(underCursor);
        }
        lastPointer = { x, y };
        return;
      }
      hoveredShape = null;

      if (lastPointer) {
        const dx = x - lastPointer.x;
        const dy = y - lastPointer.y;
        const stepDist = Math.hypot(dx, dy);
        smoothSpeed += (stepDist - smoothSpeed) * 0.25;
        distAccum += stepDist;
        while (distAccum >= SPAWN_STEP_PX && stepDist > 0) {
          distAccum -= SPAWN_STEP_PX;
          const ratio = 1 - distAccum / stepDist;
          spawnShape(lastPointer.x + dx * ratio, lastPointer.y + dy * ratio);
        }
      } else {
        spawnShape(x, y);
      }

      lastPointer = { x, y };
    };

    const handlePointerLeave = () => {
      lastPointer = null;
      hoveredShape = null;
      distAccum = 0;
    };

    const handleClick = (e: MouseEvent) => {
      const rect = root.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;

      const hit = findShapeAt(cx, cy);
      if (hit && hit !== lastClickedShape) {
        burstCount = 5;
        clickIntensity = 0;
      }
      lastClickedShape = hit;

      burstCount += 5;
      clickIntensity += 1;
      burstResetTimer = 2;
      pulseTarget = Math.min(1.5, pulseTarget + 0.15);

      const maxR = Math.hypot(width, height) + WAVE_BAND_PX;
      waves.push({ x: cx, y: cy, radius: 0, maxRadius: maxR });

      if (hit) {
        const boosted = pushColorTowardTheme({ r: hit.r, g: hit.g, b: hit.b }, clickIntensity);
        hit.r = boosted.r;
        hit.g = boosted.g;
        hit.b = boosted.b;
        triggerMorph(hit);
      }

      const centerColor = pushColorTowardTheme(pickColor(), clickIntensity);
      spawnShape(cx, cy, centerColor, true);

      let placed = 1;
      let ringIdx = 1;
      const ringGap = ((minSize + maxSize) / 2) * 2.2;
      const totalRings = Math.max(1, Math.ceil(burstCount / 8));

      while (placed < burstCount) {
        const radius = ringIdx * ringGap;
        const circumference = TAU * radius;
        const onRing = Math.min(
          burstCount - placed,
          Math.max(6, Math.floor(circumference / ringGap))
        );
        const proximity = Math.max(0, 1 - ringIdx / (totalRings + 1));

        for (let i = 0; i < onRing; i += 1) {
          const ang = (i / onRing) * TAU + ringIdx * 0.4;
          const sx = cx + Math.cos(ang) * radius;
          const sy = cy + Math.sin(ang) * radius;
          if (sx >= -maxSize && sx <= width + maxSize && sy >= -maxSize && sy <= height + maxSize) {
            const c = pushColorTowardTheme(pickColor(), clickIntensity * proximity);
            spawnShape(sx, sy, c, true);
          }
          placed += 1;
        }
        ringIdx += 1;
      }
    };

    let rafId = 0;
    let visible = true;
    let lastTime = performance.now();

    const frame = (now: number) => {
      rafId = 0;
      if (!visible || !ctx) return;

      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      pulseScale += (pulseTarget - pulseScale) * Math.min(1, dt * 8);
      pulseTarget += (1 - pulseTarget) * Math.min(1, dt * 1.5);

      if (burstResetTimer > 0) {
        burstResetTimer -= dt;
        if (burstResetTimer <= 0) {
          burstCount = 5;
          clickIntensity = 0;
          lastClickedShape = null;
        }
      }

      const targetChannel = themeData.isDark ? 255 : 15;

      for (let wIdx = waves.length - 1; wIdx >= 0; wIdx -= 1) {
        const wave = waves[wIdx];
        wave.radius += WAVE_SPEED_PX * dt;
        if (wave.radius > wave.maxRadius) {
          waves.splice(wIdx, 1);
          continue;
        }

        for (const s of shapes) {
          const dist = Math.hypot(s.x - wave.x, s.y - wave.y);
          const fromEdge = wave.radius - dist;
          if (fromEdge > 0 && fromEdge < WAVE_BAND_PX) {
            const strength = 1 - fromEdge / WAVE_BAND_PX;
            const push = Math.min(1, 0.4 * strength * dt * 4);
            s.r = clampChannel(s.r + (targetChannel - s.r) * push);
            s.g = clampChannel(s.g + (targetChannel - s.g) * push);
            s.b = clampChannel(s.b + (targetChannel - s.b) * push);
          }
        }
      }

      const speedNorm = Math.min(1, smoothSpeed / 45);
      const decayRate = 1 + speedNorm * 2.5;
      smoothSpeed *= 0.94;

      for (let i = shapes.length - 1; i >= 0; i -= 1) {
        const s = shapes[i];
        s.rotation += s.rotationSpeed * dt;
        s.rotationSpeed *= 0.997;
        if (s.morphT < 1) {
          s.morphT = Math.min(1, s.morphT + dt * 2.2);
        }
        s.life += dt * decayRate;

        const lifeFrac = s.life / s.maxLife;
        if (lifeFrac >= 1) {
          shapes.splice(i, 1);
          continue;
        }

        let scale = 1;
        if (lifeFrac < 0.06) {
          scale = lifeFrac / 0.06;
        } else if (lifeFrac > 0.6) {
          const t = (lifeFrac - 0.6) / 0.4;
          scale = 1 - t * t * t;
        }

        const renderRadius = s.size * scale * pulseScale;
        if (scale < 0.01 || renderRadius < 0.5) {
          shapes.splice(i, 1);
          continue;
        }

        const mt = s.morphT < 1 ? s.morphT * s.morphT * (3 - 2 * s.morphT) : 1;
        const r = Math.round(s.prevR + (s.r - s.prevR) * mt);
        const g = Math.round(s.prevG + (s.g - s.prevG) * mt);
        const b = Math.round(s.prevB + (s.b - s.prevB) * mt);

        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rotation);
        ctx.beginPath();
        for (let pIdx = 0; pIdx < NUM_POINTS; pIdx += 1) {
          const src = s.currentPoints[pIdx];
          const dst = s.targetPoints[pIdx];
          const px = (src.x + (dst.x - src.x) * mt) * renderRadius;
          const py = (src.y + (dst.y - src.y) * mt) * renderRadius;
          if (pIdx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${safeAlpha})`;
        ctx.fill();
        ctx.restore();
      }

      for (const wave of waves) {
        const progress = Math.min(1, wave.radius / (wave.maxRadius * 0.3));
        const alpha = Math.max(0, 1 - progress * progress) * 0.15;
        if (alpha < 0.005) continue;
        ctx.beginPath();
        ctx.arc(wave.x, wave.y, wave.radius, 0, TAU);
        ctx.strokeStyle = themeData.isDark
          ? `rgba(255, 255, 255, ${alpha})`
          : `rgba(15, 23, 42, ${alpha})`;
        ctx.lineWidth = Math.max(0.5, 2.5 * (1 - progress));
        ctx.stroke();
      }

      rafId = window.requestAnimationFrame(frame);
    };

    const startLoop = () => {
      if (!rafId && visible) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(frame);
      }
    };
    startLoop();

    root.addEventListener('pointermove', handlePointerMove);
    root.addEventListener('pointerleave', handlePointerLeave);
    root.addEventListener('click', handleClick);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
    resizeObserver?.observe(root);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entries) => {
            visible = entries[0]?.isIntersecting ?? true;
            if (visible) startLoop();
            else if (rafId) {
              window.cancelAnimationFrame(rafId);
              rafId = 0;
            }
          })
        : null;
    intersectionObserver?.observe(root);

    const themeObserver =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => {
            themeData = readThemePalette(root);
          })
        : null;
    themeObserver?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      root.removeEventListener('pointermove', handlePointerMove);
      root.removeEventListener('pointerleave', handlePointerLeave);
      root.removeEventListener('click', handleClick);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      themeObserver?.disconnect();
    };
  }, [interactive, maxShapes, maxSize, minSize, shapeOpacity]);

  return (
    <div
      ref={rootRef}
      className={cn(
        'relative w-full overflow-hidden rounded-lg border border-border-subtle bg-subtle',
        className
      )}
      {...props}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 size-full transition-opacity duration-700"
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
