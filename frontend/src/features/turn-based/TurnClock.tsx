import { MAX_TURNS, type TurnBasedState } from './turnBasedTypes';
import { formatTurnClock, getOpponent, getTurnUrgency } from './turnState';

export interface TurnClockProps {
  match: TurnBasedState;
  /** Current server time (ms). */
  now: number;
}

/** Whose turn it is and the time left, counted down to the server's `turnDeadline`. */
export function TurnClock({ match, now }: TurnClockProps) {
  if (match.status !== 'IN_PROGRESS' || !match.turnDeadline) {
    return (
      <span className="ed-label">
        {match.status === 'CANCELLED' ? 'Trận đã bị hủy' : 'Trận đã kết thúc'}
      </span>
    );
  }

  const remaining = Date.parse(match.turnDeadline) - now;
  const mine = match.currentTurnUserId === match.meId;
  const owner = mine ? 'Lượt của bạn' : `Lượt của ${getOpponent(match).displayName}`;
  const clock = formatTurnClock(remaining);

  return (
    <span
      role="timer"
      aria-label={`Lượt ${match.currentTurnNumber}/${MAX_TURNS}, ${owner}, còn ${clock}`}
      data-urgency={mine ? getTurnUrgency(remaining) : 'normal'}
      className="inline-flex items-baseline gap-2"
    >
      <span className="ed-label hidden md:inline">
        Lượt {match.currentTurnNumber}/{MAX_TURNS}
      </span>
      <span className={mine ? 'ed-label ed-label-accent' : 'ed-label'}>{owner}</span>
      <span className="ed-digits ed-digits-inline">{clock}</span>
    </span>
  );
}
