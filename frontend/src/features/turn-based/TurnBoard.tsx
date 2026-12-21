import { Badge, type BadgeProps } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import { SKIPS_TO_FORFEIT, type TurnBasedState, type TurnPlayer } from './turnBasedTypes';
import { getMe, getOpponent, getTurnSlots, skipsOf, type TurnSlotStatus } from './turnState';

const SLOT_META: Record<TurnSlotStatus, { label: string; tone: BadgeProps['tone'] }> = {
  ACTIVE: { label: 'Đang diễn ra', tone: 'brand' },
  SUBMITTED: { label: 'Đã nộp', tone: 'success' },
  SKIPPED: { label: 'Bỏ lượt', tone: 'warning' },
  UPCOMING: { label: 'Sắp tới', tone: 'neutral' },
  NOT_PLAYED: { label: 'Không diễn ra', tone: 'neutral' },
};

const timeFormat = new Intl.DateTimeFormat('vi-VN', { timeStyle: 'medium' });

function PlayerLine({
  player,
  label,
  skips,
  extra,
}: {
  player: TurnPlayer;
  label: string;
  skips: number;
  extra?: string;
}) {
  const danger = skips >= SKIPS_TO_FORFEIT - 1;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="ed-label">{label}</dt>
      <dd className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-base font-semibold text-ink-primary">
          {player.displayName}
        </span>
        <span className="ca-tabular text-sm text-ink-muted">ELO {player.eloRating}</span>
        <span className={cn('ca-tabular text-sm', danger ? 'text-warning' : 'text-ink-muted')}>
          Bỏ lượt liên tiếp: {skips}/{SKIPS_TO_FORFEIT}
        </span>
        {extra ? <span className="ca-tabular text-sm text-ink-muted">{extra}</span> : null}
      </dd>
    </div>
  );
}

export interface TurnBoardProps {
  match: TurnBasedState;
}

/** The two players with their skip counters, then the 6 turns of the match. */
export function TurnBoard({ match }: TurnBoardProps) {
  const me = getMe(match);
  const opponent = getOpponent(match);
  const slots = getTurnSlots(match);

  return (
    <section aria-labelledby="turn-board-title" className="flex flex-col gap-4">
      <h2 id="turn-board-title" className="ed-label">
        Diễn biến trận{match.isRanked ? ' · Xếp hạng' : ' · Không xếp hạng'}
      </h2>
      <dl className="grid grid-cols-2 gap-4 border-y border-border-subtle py-3">
        <PlayerLine player={me} label="Bạn" skips={skipsOf(match, me.id)} />
        <PlayerLine
          player={opponent}
          label="Đối thủ"
          skips={skipsOf(match, opponent.id)}
          extra={
            match.opponentSubmissions > 0
              ? `Đã nộp ${match.opponentSubmissions} bài`
              : undefined
          }
        />
      </dl>
      <ol aria-label="Các lượt đấu" className="flex flex-col">
        {slots.map((slot) => {
          const meta = SLOT_META[slot.status];
          const active = slot.status === 'ACTIVE';
          const isMe = slot.playerId === match.meId;
          const name = isMe ? 'Bạn' : opponent.displayName;
          const finishedAt = slot.completedAt ? timeFormat.format(new Date(slot.completedAt)) : null;
          return (
            <li
              key={slot.turnNumber}
              aria-current={active ? 'step' : undefined}
              className={cn(
                'flex items-center justify-between gap-3 border-b border-border-subtle py-2 pr-1 text-sm',
                active ? 'border-l-2 border-l-brand pl-2' : 'pl-2.5'
              )}
            >
              <span className="flex min-w-0 items-baseline gap-3">
                <span className="ed-label shrink-0">Lượt {slot.turnNumber}</span>
                <span
                  className={cn(
                    'truncate',
                    slot.status === 'UPCOMING' || slot.status === 'NOT_PLAYED'
                      ? 'text-ink-muted'
                      : 'text-ink-primary'
                  )}
                >
                  {name}
                </span>
                {finishedAt ? (
                  <span className="ca-tabular hidden text-xs text-ink-muted lg:inline">
                    {finishedAt}
                  </span>
                ) : null}
              </span>
              <Badge tone={meta.tone} mono>
                {meta.label}
              </Badge>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
