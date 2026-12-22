import * as React from 'react';
import type { AvatarMood, AvatarState, AvatarStateDefinition } from 'open-bot-avatar';
import { useOptionalTheme, type ColorPalette } from '@/core/theme/ThemeProvider';
import { cn } from '@/shared/lib/cn';
import { MascotAvatar, getMascotPalette } from './mascot';

export type MascotMood = 'idle' | 'waiting' | 'celebrate' | 'error' | 'empty';
export type MascotSize = 'sm' | 'md' | 'lg' | 'xl';

export interface MascotSlotProps extends React.HTMLAttributes<HTMLElement> {
  mood?: MascotMood;
  size?: MascotSize;
  asset?: React.ReactNode;
  avatarState?: AvatarState | AvatarStateDefinition;
  avatarMood?: AvatarMood;
  palette?: ColorPalette;
  followPointer?: boolean;
  still?: boolean;
}

const SIZE_CLASSES: Record<MascotSize, string> = {
  sm: 'size-10',
  md: 'size-16',
  lg: 'size-24',
  xl: 'size-32',
};

const SIZE_PX: Record<MascotSize, number> = {
  sm: 40,
  md: 64,
  lg: 96,
  xl: 128,
};

const MOOD_LABELS: Record<MascotMood, string> = {
  idle: 'CodeArena mascot idle',
  waiting: 'CodeArena mascot waiting',
  celebrate: 'CodeArena mascot celebrate',
  error: 'CodeArena mascot error',
  empty: 'CodeArena mascot empty',
};

const MOOD_MAP: Record<
  MascotMood,
  { state: AvatarState; mood: AvatarMood; defaultStill: boolean }
> = {
  idle: { state: 'idle', mood: 'neutral', defaultStill: false },
  waiting: { state: 'waiting', mood: 'neutral', defaultStill: false },
  celebrate: { state: 'done', mood: 'happy', defaultStill: false },
  error: { state: 'blocked', mood: 'neutral', defaultStill: false },
  empty: { state: 'idle', mood: 'neutral', defaultStill: true },
};

const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);

/** Accessible mascot slot rendering the Neon Citrus Orb (`open-bot-avatar`) or a custom asset override. */
export function MascotSlot({
  mood = 'idle',
  size = 'md',
  asset,
  avatarState,
  avatarMood,
  palette,
  followPointer = false,
  still,
  className,
  'aria-label': ariaLabel,
  ...props
}: MascotSlotProps) {
  const themeContext = useOptionalTheme();
  const label = ariaLabel ?? MOOD_LABELS[mood];
  const sizeClass = SIZE_CLASSES[size];
  const moodConfig = MOOD_MAP[mood];
  const resolvedState = avatarState ?? moodConfig.state;
  const resolvedMood = avatarMood ?? moodConfig.mood;
  const resolvedStateId = typeof resolvedState === 'string' ? resolvedState : resolvedState.id;
  const resolvedPalette: ColorPalette = palette ?? themeContext?.palette ?? 'emerald';
  const mascotTheme = getMascotPalette(resolvedPalette);
  const effectiveStill = still ?? (isJsdom || moodConfig.defaultStill);

  return (
    <div
      role="img"
      aria-label={label}
      data-mood={mood}
      data-avatar-state={resolvedStateId}
      data-avatar-mood={resolvedMood}
      data-mascot-palette={resolvedPalette}
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-visible',
        sizeClass,
        className
      )}
      {...props}
    >
      {asset ?? (
        <MascotAvatar
          size={SIZE_PX[size]}
          state={resolvedState}
          mood={resolvedMood}
          gradient={mascotTheme.gradient}
          eyeColor={mascotTheme.eyeColor}
          ribbonColor={mascotTheme.ribbonColor}
          followPointer={followPointer}
          still={effectiveStill}
          label=""
        />
      )}
    </div>
  );
}
