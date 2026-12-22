import type { ColorPalette } from '@/core/theme/ThemeProvider';

export interface GradientStop {
  /** Offset along the linear gradient, 0..1. */
  offset: number;
  /** CSS hex color string. */
  color: string;
}

export interface BodyGradient {
  /** Gradient line in 0..100 avatar viewBox coordinates. */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stops: readonly GradientStop[];
}

export interface MascotPaletteTheme {
  gradient: BodyGradient;
  eyeColor: string;
  ribbonColor: string;
}

/**
 * Neon Citrus — 5 color stops matching the reference specimen (CHROMA LAB / 006).
 * Runs diagonally from top-left (12, 12) to bottom-right (88, 88) across the orb.
 */
export const NEON_CITRUS_GRADIENT: BodyGradient = {
  x1: 12,
  y1: 12,
  x2: 88,
  y2: 88,
  stops: [
    { offset: 0, color: '#F4FF61' },
    { offset: 0.25, color: '#B8F94A' },
    { offset: 0.5, color: '#4FE08A' },
    { offset: 0.75, color: '#12B5A6' },
    { offset: 1, color: '#0A5C7A' },
  ],
};

/** High-contrast dark ink (>10:1 against the #B8F94A–#4FE08A face zone). */
export const DEFAULT_EYE_COLOR = '#151515';

/** Base hex passed to open-bot-avatar so working/done ribbons harmonize in lime–teal. */
export const DEFAULT_RIBBON_COLOR = '#12B5A6';

/** Mascot gradients and ribbon accents synchronized with each CodeArena color schema. */
export const MASCOT_PALETTES: Record<ColorPalette, MascotPaletteTheme> = {
  emerald: {
    gradient: NEON_CITRUS_GRADIENT,
    eyeColor: DEFAULT_EYE_COLOR,
    ribbonColor: DEFAULT_RIBBON_COLOR,
  },
  sunset: {
    gradient: {
      x1: 12,
      y1: 12,
      x2: 88,
      y2: 88,
      stops: [
        { offset: 0, color: '#FFE3B3' },
        { offset: 0.25, color: '#FBB931' },
        { offset: 0.5, color: '#F88F22' },
        { offset: 0.78, color: '#EA6113' },
        { offset: 1, color: '#9E2A08' },
      ],
    },
    eyeColor: '#151515',
    ribbonColor: '#EA6113',
  },
  game: {
    gradient: {
      x1: 12,
      y1: 12,
      x2: 88,
      y2: 88,
      stops: [
        { offset: 0, color: '#D9FF70' },
        { offset: 0.28, color: '#8BF042' },
        { offset: 0.55, color: '#5DD62C' },
        { offset: 0.8, color: '#337418' },
        { offset: 1, color: '#1B430C' },
      ],
    },
    eyeColor: '#151515',
    ribbonColor: '#5DD62C',
  },
  legacy: {
    gradient: {
      x1: 12,
      y1: 12,
      x2: 88,
      y2: 88,
      stops: [
        { offset: 0, color: '#D7F58C' },
        { offset: 0.28, color: '#A5E05A' },
        { offset: 0.55, color: '#7AC943' },
        { offset: 0.8, color: '#4E8F24' },
        { offset: 1, color: '#274A12' },
      ],
    },
    eyeColor: '#151515',
    ribbonColor: '#7AC943',
  },
};

/** Resolves the mascot gradient, eye color, and ribbon accent for a color schema. */
export function getMascotPalette(palette: ColorPalette = 'emerald'): MascotPaletteTheme {
  return MASCOT_PALETTES[palette] ?? MASCOT_PALETTES.emerald;
}
