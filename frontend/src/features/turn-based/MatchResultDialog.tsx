import { Link } from 'react-router-dom';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  MascotSlot,
  type MascotMood,
} from '@/shared/ui';
import type { TurnBasedState } from './turnBasedTypes';
import { describeResult, getMyEloChange, type MatchResult } from './turnState';

const MOOD: Record<MatchResult, MascotMood> = {
  WIN: 'celebrate',
  LOSS: 'error',
  DRAW: 'idle',
  CANCELLED: 'empty',
};

function eloLine(match: TurnBasedState): string {
  const change = getMyEloChange(match);
  if (change) {
    const sign = change.eloDelta > 0 ? '+' : '';
    return `ELO: ${change.eloBefore} → ${change.eloAfter} (${sign}${change.eloDelta})`;
  }
  if (!match.isRanked || match.status === 'CANCELLED') {
    return 'Trận không xếp hạng, ELO không thay đổi.';
  }
  return match.eloApplied ? 'ELO đã được cập nhật.' : 'ELO đang được cập nhật.';
}

export interface MatchResultDialogProps {
  match: TurnBasedState;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Result of the match from the player's side, opened once when the match ends. */
export function MatchResultDialog({ match, open, onOpenChange }: MatchResultDialogProps) {
  const summary = describeResult(match);
  if (!summary) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader className="items-center gap-3 text-center">
          <MascotSlot mood={MOOD[summary.result]} size="md" />
          <DialogTitle>{summary.title}</DialogTitle>
          <DialogDescription>{summary.detail}</DialogDescription>
        </DialogHeader>
        <p className="ca-tabular text-center text-sm text-ink-muted">{eloLine(match)}</p>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Xem lại trận
          </Button>
          <Button asChild variant="primary">
            <Link to="/">Về Arena</Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
