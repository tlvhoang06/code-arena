import { cn } from '@/shared/lib/cn';
import { formatCountdown, getContestPhase, getUrgency } from './contestTime';

export interface ContestCountdownProps {
  startTime: string;
  endTime: string;
  now: number;
  /** `inline` for headers, `block` and `hero` for a stacked label over large digits. */
  size?: 'inline' | 'block' | 'hero';
  className?: string;
}

/** Time left until the contest starts or ends, highlighted as the end approaches. */
export function ContestCountdown({
  startTime,
  endTime,
  now,
  size = 'inline',
  className,
}: ContestCountdownProps) {
  const window = { startTime, endTime };
  const phase = getContestPhase(window, now);
  const urgency = getUrgency(window, now);
  const target = Date.parse(phase === 'UPCOMING' ? startTime : endTime);

  return (
    <span
      role="timer"
      data-urgency={urgency}
      className={cn(
        'inline-flex',
        size === 'inline' ? 'items-baseline gap-2' : 'flex-col gap-0.5',
        className
      )}
    >
      <span className="ed-label">
        {phase === 'UPCOMING' ? 'Bắt đầu sau' : phase === 'ACTIVE' ? 'Còn lại' : 'Đã kết thúc'}
      </span>
      {phase === 'CLOSED' ? null : (
        <span className={cn('ed-digits', `ed-digits-${size}`)}>
          {formatCountdown(target - now)}
        </span>
      )}
    </span>
  );
}
