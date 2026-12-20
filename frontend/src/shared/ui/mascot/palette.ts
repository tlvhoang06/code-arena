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
