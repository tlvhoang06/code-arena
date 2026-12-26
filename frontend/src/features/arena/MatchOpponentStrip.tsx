import { AlertTriangle, CheckCircle2, Swords, WifiOff } from 'lucide-react';
import { cn } from '@/shared/lib/cn';
import { Badge } from '@/shared/ui';
import type { OpponentAlertState } from './useRealtimeMatch';

export interface MatchOpponentStripProps {
  me: {
    displayName: string;
    eloRating: number;
    submissionCount: number;
  };
  opponent: {
    displayName: string;
    eloRating: number;
    submissionCount: number;
  };
  opponentAlert: OpponentAlertState | null;
  matchFinished: boolean;
  className?: string;
}

/**
 * Honest Q-NFR-04 opponent activity strip inside the 1vs1 workspace.
 * Never fabricates opponent verdict or test-case percentages; displays only
 * identity, ELO, presence alert state, and submission count.
 */
export function MatchOpponentStrip({
  me,
  opponent,
  opponentAlert,
  matchFinished,
  className,
}: MatchOpponentStripProps) {
  const statusTone = matchFinished
    ? 'neutral'
    : opponentAlert?.kind === 'DISCONNECTED'
      ? 'danger'
      : opponentAlert?.kind === 'TAB_LEAVE'
        ? 'warning'
        : 'success';

  const statusLabel = matchFinished
    ? 'Đã kết thúc'
    : opponentAlert?.kind === 'DISCONNECTED'
      ? 'Mất kết nối'
      : opponentAlert?.kind === 'TAB_LEAVE'
        ? 'Rời tab'
        : 'Đang thi đấu';

  return (
    <div
      aria-label="Trạng thái hai đấu thủ"
      className={cn(
        'flex flex-col gap-1.5 rounded-md border border-border-subtle bg-subtle/60 px-3 py-2 text-xs',
        className
      )}
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Swords className="size-3.5 shrink-0 text-brand" aria-hidden="true" />
          <span className="truncate font-semibold text-ink-primary">{me.displayName}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 font-mono ca-tabular whitespace-nowrap">
          <span className="text-ink-muted">{me.eloRating} ELO</span>
          <span className="text-ink-muted" aria-hidden="true">·</span>
          <span className="text-ink-secondary">{me.submissionCount} lần nộp</span>
        </div>
      </div>

      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Badge tone={statusTone} className="shrink-0 gap-1">
            {opponentAlert?.kind === 'DISCONNECTED' ? (
              <WifiOff className="size-3" aria-hidden="true" />
            ) : opponentAlert?.kind === 'TAB_LEAVE' ? (
              <AlertTriangle className="size-3" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="size-3" aria-hidden="true" />
            )}
            {statusLabel}
          </Badge>
          <span className="truncate font-semibold text-ink-primary">{opponent.displayName}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 font-mono ca-tabular whitespace-nowrap">
          <span className="text-ink-muted">{opponent.eloRating} ELO</span>
          <span className="text-ink-muted" aria-hidden="true">·</span>
          <span className="text-ink-secondary">{opponent.submissionCount} lần nộp</span>
        </div>
      </div>
    </div>
  );
}
