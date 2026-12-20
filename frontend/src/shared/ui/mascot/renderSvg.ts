import { avatarFrame, type AvatarDefinition, type EyeMark, type FrameShape, type Matrix, type RenderOptions } from 'open-bot-avatar';
import { DEFAULT_EYE_COLOR, DEFAULT_RIBBON_COLOR, NEON_CITRUS_GRADIENT, type BodyGradient } from './palette.ts';

export interface GradientSvgOptions extends Omit<RenderOptions, 'color'> {
  /** Linear gradient applied seamlessly across the body and state marks. */
  gradient?: BodyGradient;
  /** Base hex color used by open-bot-avatar to tint working/done orbiting ribbons. */
  ribbonColor?: string;
  /** Override accessible label. Pass "" to mark the SVG decorative (aria-hidden). */
  label?: string;
  /** Optional custom ID prefix for SVG <defs> elements. */
  idPrefix?: string;
}

const f = (n: number): string => {
  const r = Math.round(n * 100) / 100;
  return (Object.is(r, -0) ? 0 : r).toString();
};

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const mat = (m: Matrix): string => `matrix(${m.map((v) => f(v)).join(' ')})`;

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

function hashString(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function eyeSvg(mark: EyeMark, ink: string): string {
  if (mark.shape === 'pill') {
    return `<rect x="${f(mark.x)}" y="${f(mark.y)}" width="${f(mark.width)}" height="${f(mark.height)}" rx="${f(mark.radius)}" fill="${ink}"/>`;
  }
  if (mark.shape === 'arc') {
    return `<path d="${mark.d}" fill="none" stroke="${ink}" stroke-width="${f(mark.strokeWidth)}" stroke-linecap="round"/>`;
  }
  return `<path d="${mark.d}" fill="${ink}"/>`;
}

function ribbonSvg(d: string, g: { x1: number; y1: number; x2: number; y2: number; stops: string[] }, prefix: string, index: number): string {
  const id = `${prefix}-r${index}`;
  const stops = g.stops.map((c, i) => `<stop offset="${f(i / (g.stops.length - 1))}" stop-color="${c}"/>`).join('');
  return (
    `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f(g.x1)}" y1="${f(g.y1)}" x2="${f(g.x2)}" y2="${f(g.y2)}">${stops}</linearGradient>` +
    `<path d="${d}" fill="url(#${id})"/>`
  );
}

const isMarkShape = (s: FrameShape): s is Extract<FrameShape, { kind: 'slice' }> =>
  s.kind === 'slice' && s.key.startsWith('mark-');

/**
 * Pure, DOM-free SVG generator powered by open-bot-avatar's `avatarFrame`.
 * Combines all body cross-section slices into a single <mask> so the multi-stop
 * gradient renders seamlessly with zero slice banding.
 */
export function renderGradientAvatarSvg(definition: AvatarDefinition, options: GradientSvgOptions = {}): string {
  const gradient = options.gradient ?? NEON_CITRUS_GRADIENT;
  const ribbonColor = options.ribbonColor ?? DEFAULT_RIBBON_COLOR;
  const eyeColor = options.eyeColor ?? DEFAULT_EYE_COLOR;

  const frame = avatarFrame(definition, {
    ...options,
    color: ribbonColor,
    eyeColor,
  });

  const prefix =
    options.idPrefix ??
    `nco-${hashString(
      `${definition.id}|${options.state ?? 'idle'}|${options.mood ?? 'neutral'}|${options.depth ?? 6}|${options.time ?? 0}|${gradient.stops.map((s) => `${s.offset}:${s.color}`).join(',')}|${frame.root.map(f).join(',')}`,
    )}`;

  const gradId = `${prefix}-grad`;
  const bodyMaskId = `${prefix}-body`;
  const marksMaskId = `${prefix}-marks`;

  const gradStops = gradient.stops
    .map((s) => `<stop offset="${f(s.offset)}" stop-color="${esc(s.color)}"/>`)
    .join('');

  const bodySlices: Extract<FrameShape, { kind: 'slice' }>[] = [];
  const markSlices: Extract<FrameShape, { kind: 'slice' }>[] = [];
  const eyes: Extract<FrameShape, { kind: 'eye' }>[] = [];
  const backRibbons: Extract<FrameShape, { kind: 'ribbon' }>[] = [];
  const frontRibbons: Extract<FrameShape, { kind: 'ribbon' }>[] = [];

  for (const shape of frame.shapes) {
    if (shape.kind === 'slice') {
      if (isMarkShape(shape)) markSlices.push(shape);
      else bodySlices.push(shape);
    } else if (shape.kind === 'eye') {
      eyes.push(shape);
    } else if (shape.front) {
      frontRibbons.push(shape);
    } else {
      backRibbons.push(shape);
    }
  }

  const pathDefs = frame.paths
    .map((p) => `<path id="${prefix}-${esc(p.id)}" d="${esc(p.d)}"${p.evenOdd ? ' fill-rule="evenodd"' : ''}/>`)
    .join('');

  const gradDef = `<linearGradient id="${gradId}" gradientUnits="userSpaceOnUse" x1="${f(gradient.x1)}" y1="${f(gradient.y1)}" x2="${f(gradient.x2)}" y2="${f(gradient.y2)}">${gradStops}</linearGradient>`;

  const bodyMaskDef =
    bodySlices.length > 0
      ? `<mask id="${bodyMaskId}" maskUnits="userSpaceOnUse" x="-35" y="-35" width="170" height="170">` +
        bodySlices.map((s) => `<use href="#${prefix}-${esc(s.path)}" transform="${mat(s.matrix)}" fill="#fff"/>`).join('') +
        `</mask>`
      : '';

  const marksMaskDef =
    markSlices.length > 0
      ? `<mask id="${marksMaskId}" maskUnits="userSpaceOnUse" x="-35" y="-35" width="170" height="170">` +
        markSlices.map((s) => `<use href="#${prefix}-${esc(s.path)}" transform="${mat(mulMatrix(frame.root, s.matrix))}" fill="#fff"/>`).join('') +
        `</mask>`
      : '';

  let ribbonIdx = 0;
  const backRibbonMarkup = backRibbons
    .map((r) => `<g transform="${mat(r.matrix)}">${ribbonSvg(r.d, r.gradient, prefix, ribbonIdx++)}</g>`)
    .join('');

  const bodyMarkup =
    bodySlices.length > 0
      ? `<rect x="-35" y="-35" width="170" height="170" fill="url(#${gradId})" mask="url(#${bodyMaskId})"/>`
      : '';

  const eyeMarkup = eyes
    .map((e) => `<g transform="${mat(e.matrix)}">${eyeSvg(e.mark, frame.ink)}</g>`)
    .join('');

  const frontRibbonMarkup = frontRibbons
    .map((r) => `<g transform="${mat(r.matrix)}">${ribbonSvg(r.d, r.gradient, prefix, ribbonIdx++)}</g>`)
    .join('');

  const marksMarkup =
    markSlices.length > 0
      ? `<rect x="-35" y="-35" width="170" height="170" fill="url(#${gradId})" mask="url(#${marksMaskId})"/>`
      : '';

  const hasExplicitSize = Number.isFinite(options.size) && (options.size as number) > 0;
  const sizeVal = hasExplicitSize ? f(Math.min(4096, Math.max(8, options.size as number))) : null;
  const dims = sizeVal ? ` width="${sizeVal}" height="${sizeVal}"` : '';

  const resolvedLabel = options.label !== undefined ? options.label : frame.name;
  const isDecorative = resolvedLabel === '';
  const a11y = isDecorative ? ' aria-hidden="true"' : ` role="img" aria-label="${esc(resolvedLabel)}"`;
  const title = isDecorative ? '' : `<title>${esc(resolvedLabel)}</title>`;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"${dims}${a11y} overflow="visible">` +
    title +
    `<defs>${pathDefs}${gradDef}${bodyMaskDef}${marksMaskDef}</defs>` +
    `<g transform="${mat(frame.root)}">` +
    backRibbonMarkup +
    bodyMarkup +
    eyeMarkup +
    frontRibbonMarkup +
    `</g>` +
    marksMarkup +
    `</svg>`
  );
}
