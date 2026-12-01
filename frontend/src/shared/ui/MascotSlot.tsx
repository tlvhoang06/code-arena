import * as React from 'react';
import { cn } from '@/shared/lib/cn';

export type MascotMood = 'idle' | 'waiting' | 'celebrate' | 'error' | 'empty';
export type MascotSize = 'sm' | 'md' | 'lg';

export interface MascotSlotProps extends React.HTMLAttributes<HTMLElement> {
  mood?: MascotMood;
  size?: MascotSize;
  asset?: React.ReactNode;
}

const SIZE_CLASSES: Record<MascotSize, string> = {
  sm: 'size-10',
  md: 'size-16',
  lg: 'size-24',
};

const MOOD_LABELS: Record<MascotMood, string> = {
  idle: 'CodeArena mascot idle',
  waiting: 'CodeArena mascot waiting',
  celebrate: 'CodeArena mascot celebrate',
  error: 'CodeArena mascot error',
  empty: 'CodeArena mascot empty',
};

const MOOD_ACCENT_CLASSES: Record<MascotMood, string> = {
  idle: 'text-brand',
  waiting: 'text-info',
  celebrate: 'text-brand',
  error: 'text-danger',
  empty: 'text-ink-muted',
};

function renderMoodVisor(mood: MascotMood): React.ReactNode {
  switch (mood) {
    case 'waiting':
      return (
        <>
          <circle cx="24" cy="30" r="2.5" fill="currentColor" />
          <circle cx="32" cy="30" r="2.5" fill="currentColor" opacity="0.65" />
          <circle cx="40" cy="30" r="2.5" fill="currentColor" opacity="0.35" />
          <path d="M25 40h14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </>
      );
    case 'celebrate':
      return (
        <>
          <path
            d="M21 31l3.5-4 3.5 4M36 31l3.5-4 3.5 4"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M25 38.5c2.2 2.8 11.8 2.8 14 0"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M32 6l1.8 4.2L38 12l-4.2 1.8L32 18l-1.8-4.2L26 12l4.2-1.8L32 6z"
            fill="currentColor"
          />
        </>
      );
    case 'error':
      return (
        <>
          <path
            d="M21 26l5 5m0-5l-5 5M38 26l5 5m0-5l-5 5"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M25 41c2.5-2.5 11.5-2.5 14 0"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </>
      );
    case 'empty':
      return (
        <>
          <path
            d="M21 29h6M37 29h6M26 39h12"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </>
      );
    case 'idle':
    default:
      return (
        <>
          <rect x="21" y="26" width="5" height="6" rx="1.5" fill="currentColor" />
          <rect x="38" y="26" width="5" height="6" rx="1.5" fill="currentColor" />
          <path
            d="M26 39l3 2.5L32 39l3 2.5L38 39"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
  }
}

/** Accessible mascot slot rendering token-based mood SVGs or a custom asset override. */
export function MascotSlot({
  mood = 'idle',
  size = 'md',
  asset,
  className,
  'aria-label': ariaLabel,
  ...props
}: MascotSlotProps) {
  const label = ariaLabel ?? MOOD_LABELS[mood];
  const sizeClass = SIZE_CLASSES[size];

  if (asset) {
    return (
      <div
        role="img"
        aria-label={label}
        data-mood={mood}
        className={cn('inline-flex shrink-0 items-center justify-center', sizeClass, className)}
        {...props}
      >
        {asset}
      </div>
    );
  }

  return (
    <svg
      role="img"
      aria-label={label}
      data-mood={mood}
      viewBox="0 0 64 64"
      fill="none"
      className={cn('shrink-0', sizeClass, MOOD_ACCENT_CLASSES[mood], className)}
      {...(props as React.SVGAttributes<SVGSVGElement>)}
    >
      <rect
        x="10"
        y="16"
        width="44"
        height="34"
        rx="8"
        fill="var(--ca-bg-elevated)"
        stroke="var(--ca-border-strong)"
        strokeWidth="2"
      />
      <rect
        x="15"
        y="21"
        width="34"
        height="24"
        rx="4"
        fill="var(--ca-bg-subtle)"
        stroke="var(--ca-border-subtle)"
        strokeWidth="1.5"
      />
      <path
        d="M10 29H6v8h4M54 29h4v8h-4"
        stroke="var(--ca-border-strong)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {renderMoodVisor(mood)}
    </svg>
  );
}
