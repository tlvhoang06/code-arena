// Adapted from Lucian UX/UI Prompt #100 · MIT License (c) 2026 Seokwoooo
import * as React from 'react';
import { cn } from '@/shared/lib/cn';

export interface FlipCountdownTimerProps extends React.HTMLAttributes<HTMLDivElement> {
  remainingSeconds: number;
  totalSeconds?: number;
  urgentThresholdSeconds?: number;
  criticalThresholdSeconds?: number;
  label?: string;
  size?: 'sm' | 'md';
  running?: boolean;
  showProgress?: boolean;
}

function formatClockTokens(seconds: number): string[] {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');

  if (hrs > 0) {
    const hh = String(hrs).padStart(2, '0');
    return [...hh.split(''), ':', ...mm.split(''), ':', ...ss.split('')];
  }
  return [...mm.split(''), ':', ...ss.split('')];
}

interface FlipDigitCardProps {
  digit: string;
  size: 'sm' | 'md';
  toneClass: string;
}

function FlipDigitCard({ digit, size, toneClass }: FlipDigitCardProps) {
  const prevDigitRef = React.useRef(digit);
  const [flipState, setFlipState] = React.useState<{ old: string; next: string; seq: number } | null>(
    null
  );

  React.useEffect(() => {
    if (prevDigitRef.current !== digit) {
      const old = prevDigitRef.current;
      prevDigitRef.current = digit;
      setFlipState((curr) => ({ old, next: digit, seq: (curr?.seq ?? 0) + 1 }));
    }
  }, [digit]);

  const cardSizeClass =
    size === 'sm' ? 'h-9 w-7 text-xl' : 'h-12 w-9 text-3xl';

  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative inline-block overflow-hidden rounded-md border border-border-muted bg-elevated text-center font-mono font-bold ca-tabular',
        cardSizeClass,
        toneClass
      )}
    >
      <span className="absolute inset-x-0 top-0 h-1/2 overflow-hidden bg-elevated">
        <b className="absolute inset-x-0 top-0 flex h-[200%] items-center justify-center font-bold leading-none">
          {digit}
        </b>
      </span>

      <span className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden bg-surface">
        <b className="absolute inset-x-0 bottom-0 flex h-[200%] items-center justify-center font-bold leading-none">
          {digit}
        </b>
      </span>

      {flipState ? (
        <React.Fragment key={flipState.seq}>
          <span className="ca-flip-top-anim absolute inset-x-0 top-0 z-10 h-1/2 overflow-hidden bg-elevated">
            <b className="absolute inset-x-0 top-0 flex h-[200%] items-center justify-center font-bold leading-none">
              {flipState.old}
            </b>
          </span>
          <span className="ca-flip-bottom-anim absolute inset-x-0 bottom-0 z-10 h-1/2 overflow-hidden bg-surface">
            <b className="absolute inset-x-0 bottom-0 flex h-[200%] items-center justify-center font-bold leading-none">
              {flipState.next}
            </b>
          </span>
        </React.Fragment>
      ) : null}

      <span className="pointer-events-none absolute inset-x-0 top-1/2 z-20 h-px bg-app/75" />
    </span>
  );
}

/**
 * Split-flap countdown clock with urgent/critical color thresholds and server-sync friendly props.
 */
export function FlipCountdownTimer({
  remainingSeconds,
  totalSeconds,
  urgentThresholdSeconds = 60,
  criticalThresholdSeconds = 10,
  label = 'Time remaining',
  size = 'md',
  running = true,
  showProgress = false,
  className,
  ...props
}: FlipCountdownTimerProps) {
  const safeSeconds = Math.max(0, Math.floor(remainingSeconds));
  const prevSecondsRef = React.useRef(safeSeconds);
  const [justFinished, setJustFinished] = React.useState(false);

  React.useEffect(() => {
    if (prevSecondsRef.current > 0 && safeSeconds === 0) {
      setJustFinished(true);
    } else if (safeSeconds > 0 && justFinished) {
      setJustFinished(false);
    }
    prevSecondsRef.current = safeSeconds;
  }, [safeSeconds, justFinished]);

  const isCritical = safeSeconds > 0 && safeSeconds <= criticalThresholdSeconds;
  const isUrgent = !isCritical && safeSeconds > 0 && safeSeconds <= urgentThresholdSeconds;
  const isDone = safeSeconds === 0;

  const toneClass = isDone
    ? 'text-ink-muted'
    : isCritical
      ? 'text-danger'
      : isUrgent
        ? 'text-warning'
        : 'text-ink-primary';

  const barToneClass = isDone
    ? 'bg-ink-muted'
    : isCritical
      ? 'bg-danger'
      : isUrgent
        ? 'bg-warning'
        : 'bg-brand';

  const tokens = formatClockTokens(safeSeconds);
  const formattedLabel = tokens.join('');
  const progressRatio =
    typeof totalSeconds === 'number' && totalSeconds > 0
      ? Math.max(0, Math.min(1, safeSeconds / totalSeconds))
      : 0;

  return (
    <div className={cn('inline-flex flex-col gap-1.5', className)} {...props}>
      <div
        role="timer"
        aria-label={`${label}: ${formattedLabel}`}
        className={cn(
          'inline-flex items-center gap-1',
          justFinished && 'ca-timer-shake'
        )}
      >
        {tokens.map((tok, idx) =>
          tok === ':' ? (
            <span
              key={`sep-${idx}`}
              aria-hidden="true"
              className={cn(
                'flex flex-col gap-1 px-0.5',
                running && safeSeconds > 0 && 'ca-colon-blink'
              )}
            >
              <i className="block size-1 rounded-full bg-ink-muted" />
              <i className="block size-1 rounded-full bg-ink-muted" />
            </span>
          ) : (
            <FlipDigitCard
              key={`slot-${idx}-${tokens.length}`}
              digit={tok}
              size={size}
              toneClass={toneClass}
            />
          )
        )}
      </div>

      {showProgress && typeof totalSeconds === 'number' && totalSeconds > 0 ? (
        <div
          aria-hidden="true"
          className="h-1 w-full overflow-hidden rounded-sm bg-elevated"
        >
          <div
            style={{ transform: `scaleX(${progressRatio})` }}
            className={cn(
              'h-full origin-left rounded-sm transition-[transform,background-color] duration-300 linear',
              barToneClass
            )}
          />
        </div>
      ) : null}
    </div>
  );
}
