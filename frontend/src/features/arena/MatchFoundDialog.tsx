import { AlertTriangle, Check, Loader2, RotateCcw, Swords } from 'lucide-react';
import { resolveRankTier } from '@/shared/lib/rankConfig';
import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FlipCountdownTimer,
  RankMedal,
} from '@/shared/ui';
import { READY_CHECK_TOTAL_SECONDS } from './matchmakingApi';
import type { MatchedState, MatchmakingPhase } from './useMatchmaking';

export interface MatchFoundDialogProps {
  phase: MatchmakingPhase;
  me: { displayName: string; eloRating: number } | null;
  matchedState: MatchedState | null;
  cancelReason: string | null;
  errorMessage: string | null;
  readySubmitting: boolean;
  now: number;
  isMock?: boolean;
  onConfirmReady: () => void;
  onRequeue: () => void;
  onDismiss: () => void;
}

function getCancelDescription(reason: string | null): string {
  if (reason === 'NO_PROBLEM_AVAILABLE') {
    return 'Hệ thống không tìm được đề bài phù hợp cho cả hai đấu thủ. ELO không thay đổi.';
  }
  return 'Một trong hai đấu thủ đã không xác nhận sẵn sàng trong 15 giây. ELO không thay đổi.';
}

/**
 * 15-second Ready Check confirmation modal for matched 1vs1 games.
 * Keeps a single primary CTA (`Sẵn sàng!`) with no fake Decline button per Decision D2.
 */
export function MatchFoundDialog({
  phase,
  me,
  matchedState,
  cancelReason,
  errorMessage,
  readySubmitting,
  now,
  isMock = false,
  onConfirmReady,
  onRequeue,
  onDismiss,
}: MatchFoundDialogProps) {
  const open = phase === 'matched' || phase === 'cancelled';
  const isMatched = phase === 'matched' && matchedState !== null;

  const deadlineMs = matchedState ? Date.parse(matchedState.readyDeadlineAt) : NaN;
  const remainingSeconds =
    Number.isFinite(deadlineMs)
      ? Math.max(0, Math.ceil((deadlineMs - now) / 1000))
      : READY_CHECK_TOTAL_SECONDS;

  const myTier = resolveRankTier(undefined, me?.eloRating ?? 1200);
  const opponentElo = matchedState?.opponent?.eloRating ?? 1200;
  const opponentTier = resolveRankTier(undefined, opponentElo);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && phase === 'cancelled') {
          onDismiss();
        }
      }}
    >
      <DialogContent
        className="max-w-lg"
        hideCloseButton={isMatched}
        onInteractOutside={(event) => {
          if (isMatched) {
            event.preventDefault();
          }
        }}
        onEscapeKeyDown={(event) => {
          if (isMatched) {
            event.preventDefault();
          }
        }}
      >
        {isMatched && matchedState ? (
          <>
            <DialogHeader className="items-center gap-2 pr-0 text-center">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Badge tone="brand">1vs1 Ranked</Badge>
                {isMock ? <Badge tone="neutral">Chế độ mẫu</Badge> : null}
              </div>
              <DialogTitle className="text-xl font-bold tracking-tight">
                Đã tìm thấy đối thủ!
              </DialogTitle>
              <DialogDescription>
                Xác nhận sẵn sàng trước khi đồng hồ về 00:00 để mở đề đồng bộ.
              </DialogDescription>
            </DialogHeader>

            <div className="flex justify-center py-2">
              <FlipCountdownTimer
                remainingSeconds={remainingSeconds}
                totalSeconds={READY_CHECK_TOTAL_SECONDS}
                urgentThresholdSeconds={8}
                criticalThresholdSeconds={5}
                label="Thời gian xác nhận sẵn sàng"
                size="md"
                showProgress={true}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
              <div className="flex items-center gap-3 rounded-lg border border-border-subtle bg-subtle/60 p-3">
                <RankMedal tier={myTier} size={36} className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink-primary">
                    {me?.displayName ?? 'Bạn'}
                  </p>
                  <p className="font-mono text-xs ca-tabular whitespace-nowrap text-ink-muted">
                    {me?.eloRating ?? 1200} ELO
                  </p>
                </div>
                <Badge tone={matchedState.myReady ? 'success' : 'neutral'}>
                  {matchedState.myReady ? 'Sẵn sàng' : 'Chờ'}
                </Badge>
              </div>

              <div className="hidden justify-center sm:flex" aria-hidden="true">
                <Swords className="size-4 text-ink-muted" />
              </div>

              <div className="flex items-center gap-3 rounded-lg border border-border-subtle bg-subtle/60 p-3">
                <RankMedal tier={opponentTier} size={36} className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink-primary">
                    {matchedState.opponent?.displayName ?? 'Đang tải đối thủ...'}
                  </p>
                  <p className="font-mono text-xs ca-tabular whitespace-nowrap text-ink-muted">
                    {matchedState.opponent ? `${matchedState.opponent.eloRating} ELO` : '— ELO'}
                  </p>
                </div>
                <Badge tone={matchedState.opponentReady ? 'success' : 'neutral'}>
                  {matchedState.opponentReady ? 'Sẵn sàng' : 'Chờ'}
                </Badge>
              </div>
            </div>

            {errorMessage ? (
              <p role="alert" className="text-center text-xs font-medium text-danger">
                {errorMessage}
              </p>
            ) : (
              <p className="text-center text-xs text-ink-muted">
                Không xác nhận trong 15 giây sẽ tự động hủy trận (không trừ ELO).
              </p>
            )}

            <DialogFooter className="sm:justify-center">
              <Button
                type="button"
                variant="tactile"
                size="lg"
                isLoading={readySubmitting}
                disabled={matchedState.myReady || remainingSeconds <= 0}
                onClick={onConfirmReady}
                className="w-full sm:w-auto sm:min-w-52 [@media(pointer:coarse)]:min-h-11"
              >
                {matchedState.myReady ? (
                  <>
                    {matchedState.bothReady ? (
                      <Check className="size-4" aria-hidden="true" />
                    ) : (
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    )}
                    <span>
                      {matchedState.bothReady
                        ? 'Đang mở phòng đấu...'
                        : 'Đã sẵn sàng · Chờ đối thủ'}
                    </span>
                  </>
                ) : (
                  <>
                    <Check className="size-4" aria-hidden="true" />
                    <span>Sẵn sàng!</span>
                  </>
                )}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader className="items-center gap-2 pr-0 text-center">
              <AlertTriangle className="size-8 text-warning" aria-hidden="true" />
              <DialogTitle>Trận đấu đã bị hủy</DialogTitle>
              <DialogDescription>{getCancelDescription(cancelReason)}</DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:justify-center">
              <Button
                type="button"
                variant="outline"
                onClick={onDismiss}
                className="[@media(pointer:coarse)]:min-h-11"
              >
                Về Arena
              </Button>
              <Button
                type="button"
                variant="tactile"
                onClick={onRequeue}
                className="[@media(pointer:coarse)]:min-h-11"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                Tìm trận lại
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
