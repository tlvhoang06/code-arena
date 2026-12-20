import type { AvatarFrame, EyeMark, FrameShape, Matrix } from 'open-bot-avatar';
import type { BodyGradient } from './palette.ts';

/** Padding around the 0..100 viewBox so hops and orbiting ribbons never clip. */
export const VIEW_PADDING = 25;
/** Total viewBox span painted by the canvas (-25..125). */
export const VIEW_SPAN = 100 + VIEW_PADDING * 2;

const MAX_PATH_CACHE = 256;
const pathCache = new Map<string, Path2D>();

function getPath2D(d: string): Path2D {
  let cached = pathCache.get(d);
  if (!cached) {
    if (pathCache.size >= MAX_PATH_CACHE) pathCache.clear();
    cached = new Path2D(d);
    pathCache.set(d, cached);
  }
  return cached;
}

function mulMatrix(a: Matrix, b: Matrix): Matrix {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

function applyBaseTransform(ctx: CanvasRenderingContext2D, scale: number, m: Matrix): void {
  ctx.setTransform(
    scale * m[0],
    scale * m[1],
    scale * m[2],
    scale * m[3],
    scale * (m[4] + VIEW_PADDING),
    scale * (m[5] + VIEW_PADDING),
  );
}

function fillBodyGradient(ctx: CanvasRenderingContext2D, gradient: BodyGradient, w: number, h: number): void {
  const g = ctx.createLinearGradient(gradient.x1, gradient.y1, gradient.x2, gradient.y2);
  for (const stop of gradient.stops) g.addColorStop(stop.offset, stop.color);
  ctx.fillStyle = g;
  ctx.fillRect(-VIEW_PADDING, -VIEW_PADDING, w, h);
}

function drawEye(ctx: CanvasRenderingContext2D, mark: EyeMark, ink: string): void {
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (mark.shape === 'path') {
    ctx.fill(getPath2D(mark.d));
    return;
  }
  if (mark.shape === 'arc') {
    ctx.lineWidth = mark.strokeWidth;
    ctx.stroke(getPath2D(mark.d));
    return;
  }
  const { x, y, width: w, height: h, radius: r } = mark;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  ctx.fill();
}

function drawRibbon(ctx: CanvasRenderingContext2D, shape: Extract<FrameShape, { kind: 'ribbon' }>): void {
  const rg = shape.gradient;
  const g = ctx.createLinearGradient(rg.x1, rg.y1, rg.x2, rg.y2);
  const count = rg.stops.length;
  rg.stops.forEach((color, i) => {
    g.addColorStop(count > 1 ? i / (count - 1) : 0, color);
  });
  ctx.fillStyle = g;
  ctx.fill(getPath2D(shape.d));
}

export interface GradientPaintOptions {
  /** Logical CSS size of the square avatar box (px). */
  size: number;
  /** Device pixel ratio. */
  dpr: number;
  /** Multi-stop linear gradient applied seamlessly to body slices and state marks. */
  gradient: BodyGradient;
  /** Optional reusable scratch canvas for seamless mask compositing. */
  scratchCanvas?: HTMLCanvasElement;
}

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/**
 * Paint a single `AvatarFrame` onto a 2D canvas covering viewBox `-25..125`
 * with a seamless multi-stop linear gradient (no slice banding or seams).
 */
export function paintGradientFrame(
  ctx: CanvasRenderingContext2D,
  frame: AvatarFrame,
  options: GradientPaintOptions,
): void {
  const { size, dpr, gradient } = options;
  if (size <= 0) return;

  const scale = (size / 100) * dpr;
  const pxW = ctx.canvas.width;
  const pxH = ctx.canvas.height;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pxW, pxH);

  const pathLookup = new Map(frame.paths.map((p) => [p.id, p]));

  const backRibbons: Extract<FrameShape, { kind: 'ribbon' }>[] = [];
  const bodySlices: Extract<FrameShape, { kind: 'slice' }>[] = [];
  const eyes: Extract<FrameShape, { kind: 'eye' }>[] = [];
  const frontRibbons: Extract<FrameShape, { kind: 'ribbon' }>[] = [];
  const markSlices: Extract<FrameShape, { kind: 'slice' }>[] = [];

  for (const shape of frame.shapes) {
    if (shape.kind === 'slice') {
      if (shape.key.startsWith('mark-')) markSlices.push(shape);
      else bodySlices.push(shape);
    } else if (shape.kind === 'eye') {
      eyes.push(shape);
    } else if (shape.front) {
      frontRibbons.push(shape);
    } else {
      backRibbons.push(shape);
    }
  }

  // 1. Back ribbons (stationary relative to viewport)
  for (const ribbon of backRibbons) {
    applyBaseTransform(ctx, scale, mulMatrix(frame.root, ribbon.matrix));
    drawRibbon(ctx, ribbon);
  }

  // Helper: composite a slice group into an offscreen mask canvas, then fill with 1 seamless gradient
  const compositeSlices = (
    slices: Extract<FrameShape, { kind: 'slice' }>[],
    rootTransform: Matrix,
    composeWithRoot: boolean,
  ) => {
    if (slices.length === 0) return;
    const scratch = options.scratchCanvas ?? document.createElement('canvas');
    if (scratch.width !== pxW || scratch.height !== pxH) {
      scratch.width = pxW;
      scratch.height = pxH;
    }
    const sctx = scratch.getContext('2d');
    if (!sctx) return;

    sctx.globalCompositeOperation = 'source-over';
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, pxW, pxH);
    sctx.fillStyle = '#ffffff';

    for (const slice of slices) {
      const entry = pathLookup.get(slice.path);
      if (!entry) continue;
      const m = composeWithRoot ? mulMatrix(frame.root, slice.matrix) : mulMatrix(rootTransform, slice.matrix);
      applyBaseTransform(sctx, scale, m);
      sctx.fill(getPath2D(entry.d), entry.evenOdd ? 'evenodd' : 'nonzero');
    }

    sctx.globalCompositeOperation = 'source-in';
    applyBaseTransform(sctx, scale, composeWithRoot ? IDENTITY : rootTransform);
    fillBodyGradient(sctx, gradient, VIEW_SPAN, VIEW_SPAN);
    sctx.globalCompositeOperation = 'source-over';

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(scratch, 0, 0);
  };

  // 2. Body slices (gradient moves/squashes/rotates with body)
  compositeSlices(bodySlices, frame.root, false);

  // 3. Eyes (sharp dark ink on top of body)
  for (const eye of eyes) {
    applyBaseTransform(ctx, scale, mulMatrix(frame.root, eye.matrix));
    drawEye(ctx, eye.mark, frame.ink);
  }

  // 4. Front ribbons
  for (const ribbon of frontRibbons) {
    applyBaseTransform(ctx, scale, mulMatrix(frame.root, ribbon.matrix));
    drawRibbon(ctx, ribbon);
  }

  // 5. Marks (thinking dots / blocked exclamation mark — stationary in 0..100 space)
  compositeSlices(markSlices, IDENTITY, true);
}
