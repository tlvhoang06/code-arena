import { Link } from 'react-router-dom';
import type { MatchDetail } from '@/core/types/api';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  MascotSlot,
  RollingNumber,
  type MascotMood,
} from '@/shared/ui';
import type { PlayerEloChange } from './matchRealtimeApi';

export type MatchResultKind = 'WIN' | 'LOSS' | 'DRAW' | 'CANCELLED';

export interface MatchResultModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  match: MatchDetail;
  myUserId: number;
  finishReason: string | null;
  cancelReason: string | null;
  myEloChange: PlayerEloChange | null;
}

const MOOD_BY_RESULT: Record<MatchResultKind, MascotMood> = {
  WIN: 'celebrate',
  LOSS: 'error',
  DRAW: 'idle',
  CANCELLED: 'empty',
};

const TITLE_BY_RESULT: Record<MatchResultKind, string> = {
  WIN: 'Chiến thắng!',
  LOSS: 'Thất bại',
  DRAW: 'Hòa trận',
  CANCELLED: 'Trận đấu đã bị hủy',
};

function resolveResultKind(match: MatchDetail, myUserId: number): MatchResultKind | null {
  if (match.status === 'CANCELLED') {
    return 'CANCELLED';
  }
  if (match.status !== 'FINISHED') {
    return null;
  }
  if (match.outcome === 'DRAW') {
    return 'DRAW';
  }
  if (match.winnerId === myUserId) {
    return 'WIN';
  }
  const isPlayerA = match.playerA.id === myUserId;
  if (match.outcome === 'PLAYER_A_WIN' || match.outcome === 'FORFEIT_B') {
    return isPlayerA ? 'WIN' : 'LOSS';
  }
  if (match.outcome === 'PLAYER_B_WIN' || match.outcome === 'FORFEIT_A') {
    return isPlayerA ? 'LOSS' : 'WIN';
  }
  return 'DRAW';
}

function describeReason(
  result: MatchResultKind,
  finishReason: string | null,
  cancelReason: string | null
): string {
  if (result === 'CANCELLED') {
    if (cancelReason === 'NO_PROBLEM_AVAILABLE') {
      return 'Không còn đề bài phù hợp cho cả hai đấu thủ.';
    }
    return 'Trận đấu bị hủy do quá hạn xác nhận sẵn sàng.';
  }
  switch (finishReason) {
    case 'ACCEPTED_FIRST':
      return result === 'WIN'
        ? 'Bạn đã đạt Accepted trước đối thủ.'
        : 'Đối thủ đã đạt Accepted trước bạn.';
    case 'OPPONENT_DISCONNECTED':
      return result === 'WIN'
        ? 'Đối thủ mất kết nối quá 3 phút.'
        : 'Bạn đã mất kết nối quá 3 phút.';
    case 'OPPONENT_TAB_LEAVE':
      return result === 'WIN'
        ? 'Đối thủ rời khỏi tab thi đấu quá 30 giây.'
        : 'Bạn đã rời khỏi tab thi đấu quá 30 giây.';
    case 'BOTH_DISCONNECTED':
      return 'Cả hai đấu thủ cùng mất kết nối.';
    case 'TIME_EXPIRED':
      return 'Hết thời gian thi đấu và chưa bên nào đạt Accepted.';
    case 'FORFEIT':
      return result === 'WIN' ? 'Đối thủ đã bị xử thua.' : 'Bạn đã bị xử thua.';
    default:
      if (result === 'WIN') return 'Bạn đã giành chiến thắng trong trận đấu này.';
      if (result === 'LOSS') return 'Rất tiếc, bạn đã thua trận đấu này.';
      return 'Hai đấu thủ có kết quả ngang nhau.';
  }
}

/**
 * Post-match Victory / Defeat / Draw / Cancelled modal with rolling ELO delta.
 * `MascotSlot` appears here only after the active duel has ended.
 */
export function MatchResultModal({
  open,
  onOpenChange,
  match,
  myUserId,
  finishReason,
  cancelReason,
  myEloChange,
}: MatchResultModalProps) {
  const result = resolveResultKind(match, myUserId);
  if (!result) {
    return null;
  }

  const description = describeReason(result, finishReason, cancelReason);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="items-center gap-2 pr-0 text-center">
          <MascotSlot mood={MOOD_BY_RESULT[result]} size="md" />
          <DialogTitle
            className={
              result === 'WIN'
                ? 'text-2xl font-bold text-success'
                : result === 'LOSS'
                  ? 'text-2xl font-bold text-danger'
                  : 'text-2xl font-bold text-ink-primary'
            }
          >
            {TITLE_BY_RESULT[result]}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-2 rounded-lg border border-border-subtle bg-subtle/60 px-4 py-4">
          {result === 'CANCELLED' || !match.isRanked ? (
            <p className="text-center text-sm text-ink-muted">
              Trận không xếp hạng — ELO không thay đổi.
            </p>
          ) : myEloChange ? (
            <>
              <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                ELO hiện tại
              </span>
              <RollingNumber
                value={myEloChange.eloAfter}
                delta={myEloChange.eloDelta}
                deltaLabel="ELO"
                size="lg"
                ariaLabel={`ELO mới ${myEloChange.eloAfter}, thay đổi ${myEloChange.eloDelta > 0 ? `+${myEloChange.eloDelta}` : myEloChange.eloDelta}`}
              />
              <p className="font-mono text-xs ca-tabular whitespace-nowrap text-ink-muted">
                {myEloChange.eloBefore} → {myEloChange.eloAfter}
              </p>
            </>
          ) : (
            <p className="text-center text-sm text-ink-muted">
              {match.eloApplied ? 'ELO đã được cập nhật.' : 'ELO đang được cập nhật...'}
            </p>
          )}
        </div>

        <DialogFooter className="gap-2 sm:justify-center">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="[@media(pointer:coarse)]:min-h-11"
          >
            Xem lại bài làm
          </Button>
          {match.privateRoomId !== null ? (
            <Button
              asChild
              variant="secondary"
              className="[@media(pointer:coarse)]:min-h-11"
            >
              <Link to="/rooms">Phòng riêng</Link>
            </Button>
          ) : null}
          <Button
            asChild
            variant="primary"
            className="[@media(pointer:coarse)]:min-h-11"
          >
            <Link to="/">Về Arena</Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
