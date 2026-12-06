// Adapted from Lucian UX/UI Prompt #186 · MIT License (c) 2026 Seokwoooo
import * as React from 'react';
import { Swords, User } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Badge } from './Badge';

export interface RadarCandidate {
  id: string;
  label: string;
  elo?: number;
  angleDeg: number;
  distanceRatio: number;
  state?: 'detected' | 'connecting' | 'matched';
}

export interface MatchmakingRadarProps extends React.HTMLAttributes<HTMLDivElement> {
  scanning?: boolean;
  eloRating: number;
  tolerance?: number;
  elapsedSeconds?: number;
  statusText?: string;
  candidates?: RadarCandidate[];
  onCandidateSelect?: (id: string) => void;
  action?: React.ReactNode;
}

const STAGE_SIZE = 220;
const CENTER = STAGE_SIZE / 2;
const MAX_RADIUS = 92;

function formatElapsed(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

/**
 * Interactive matchmaking radar displaying expanding ELO search tolerance and opponent lock-on signals.
 */
export function MatchmakingRadar({
  scanning = true,
  eloRating,
  tolerance = 100,
  elapsedSeconds,
  statusText,
  candidates = [],
  onCandidateSelect,
  action,
  className,
  ...props
}: MatchmakingRadarProps) {
  const resolvedStatus =
    statusText ??
    (scanning
      ? `Scanning ELO ${eloRating} ±${tolerance}...`
      : candidates.some((c) => c.state === 'matched')
        ? 'Opponent matched'
        : 'Matchmaking idle');

  const positioned = candidates.map((candidate) => {
    const rad = (candidate.angleDeg * Math.PI) / 180;
    const clampedDist = Math.max(0.25, Math.min(0.95, candidate.distanceRatio));
    const x = CENTER + Math.sin(rad) * clampedDist * MAX_RADIUS;
    const y = CENTER - Math.cos(rad) * clampedDist * MAX_RADIUS;
    return { ...candidate, x, y };
  });

  return (
    <div
      className={cn(
        'flex w-full flex-col gap-4 rounded-lg border border-border-muted bg-surface p-4',
        className
      )}
      {...props}
    >
      <div className="relative mx-auto size-[220px] shrink-0 overflow-hidden rounded-full border border-border-muted bg-subtle">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[16%] rounded-full border border-border-subtle"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[33%] rounded-full border border-border-subtle"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border-subtle"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border-subtle"
        />

        {scanning ? (
          <>
            <div
              aria-hidden="true"
              className="ca-radar-sweep pointer-events-none absolute inset-0 rounded-full"
            />
            <span
              aria-hidden="true"
              className="ca-radar-wave pointer-events-none absolute inset-0 rounded-full border border-brand/50"
            />
            <span
              aria-hidden="true"
              className="ca-radar-wave-delayed pointer-events-none absolute inset-0 rounded-full border border-brand/40"
            />
          </>
        ) : null}

        <svg
          aria-hidden="true"
          viewBox={`0 0 ${STAGE_SIZE} ${STAGE_SIZE}`}
          className="pointer-events-none absolute inset-0 size-full"
        >
          {positioned.map((candidate) => {
            const isActive = candidate.state === 'connecting' || candidate.state === 'matched';
            if (!isActive) return null;
            return (
              <line
                key={`line-${candidate.id}`}
                x1={CENTER}
                y1={CENTER}
                x2={candidate.x}
                y2={candidate.y}
                stroke="var(--ca-brand)"
                strokeWidth="2"
                strokeLinecap="round"
                className={candidate.state === 'connecting' ? 'ca-radar-flow' : undefined}
              />
            );
          })}
        </svg>

        <div
          aria-label="Your ELO node"
          className="absolute top-1/2 left-1/2 z-10 grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-md border border-brand bg-elevated text-brand"
        >
          <Swords className="size-4" aria-hidden="true" />
        </div>

        {positioned.map((candidate) => {
          const isMatched = candidate.state === 'matched';
          const isConnecting = candidate.state === 'connecting';

          return (
            <button
              key={candidate.id}
              type="button"
              onClick={() => onCandidateSelect?.(candidate.id)}
              style={{ left: `${candidate.x}px`, top: `${candidate.y}px` }}
              aria-label={
                candidate.elo !== undefined
                  ? `${candidate.label} (ELO ${candidate.elo})`
                  : candidate.label
              }
              className={cn(
                'ca-radar-ping absolute z-20 grid size-9 -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full border text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand',
                isMatched
                  ? 'border-brand bg-brand text-brand-foreground'
                  : isConnecting
                    ? 'border-brand bg-elevated text-brand'
                    : 'border-border-strong bg-elevated text-ink-primary hover:border-brand'
              )}
            >
              <User className="size-4" aria-hidden="true" />
              <span className="pointer-events-none absolute top-10 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-sm border border-border-subtle bg-surface px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary">
                {candidate.label}
                {candidate.elo !== undefined ? ` · ${candidate.elo}` : ''}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="brand" mono>
              ELO {eloRating} ±{tolerance}
            </Badge>
            {typeof elapsedSeconds === 'number' ? (
              <Badge tone="neutral" mono>
                {formatElapsed(elapsedSeconds)}
              </Badge>
            ) : null}
          </div>
          <p aria-live="polite" className="truncate text-xs text-ink-secondary">
            {resolvedStatus}
          </p>
        </div>

        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
    </div>
  );
}
