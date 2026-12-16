import type { ContestDetail, ContestStatus } from '@/core/types/api';

type ContestWindow = Pick<ContestDetail, 'startTime' | 'endTime'>;

export type SubmitLock = 'NOT_STARTED' | 'ENDED' | 'NOT_REGISTERED';

export const SUBMIT_LOCK_MESSAGES: Record<SubmitLock, string> = {
  NOT_STARTED: 'Kỳ thi chưa bắt đầu, chưa thể nộp bài.',
  ENDED: 'Kỳ thi đã hết giờ, không thể nộp bài nữa.',
  NOT_REGISTERED: 'Bạn chưa đăng ký kỳ thi này nên không thể nộp bài.',
};

export const PHASE_META: Record<
  ContestStatus,
  { label: string; tone: 'info' | 'success' | 'neutral' }
> = {
  UPCOMING: { label: 'Sắp diễn ra', tone: 'info' },
  ACTIVE: { label: 'Đang diễn ra', tone: 'success' },
  CLOSED: { label: 'Đã kết thúc', tone: 'neutral' },
};

/**
 * Derives the phase from the contest window instead of trusting the `status` field,
 * which goes stale while a page stays open. The end instant already counts as closed.
 */
export function getContestPhase(contest: ContestWindow, now: number): ContestStatus {
  if (now < Date.parse(contest.startTime)) {
    return 'UPCOMING';
  }
  return now < Date.parse(contest.endTime) ? 'ACTIVE' : 'CLOSED';
}

/** Returns why submitting is blocked right now, or `null` when it is allowed. */
export function getSubmitLock(
  contest: ContestWindow & Pick<ContestDetail, 'isRegistered'>,
  now: number
): SubmitLock | null {
  const phase = getContestPhase(contest, now);
  if (phase === 'UPCOMING') {
    return 'NOT_STARTED';
  }
  if (phase === 'CLOSED') {
    return 'ENDED';
  }
  return contest.isRegistered ? null : 'NOT_REGISTERED';
}

/** Formats a remaining duration as `HH:MM:SS`, prefixed with days when needed. */
export function formatCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const clock = [
    Math.floor((totalSeconds % 86400) / 3600),
    Math.floor((totalSeconds % 3600) / 60),
    totalSeconds % 60,
  ]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
  return days > 0 ? `${days} ngày ${clock}` : clock;
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export type Urgency = 'normal' | 'soon' | 'critical';

/** How close a running contest is to its end: under 5 minutes, then under 1 minute. */
export function getUrgency(contest: ContestWindow, now: number): Urgency {
  if (getContestPhase(contest, now) !== 'ACTIVE') {
    return 'normal';
  }
  const remaining = Date.parse(contest.endTime) - now;
  if (remaining <= 60_000) {
    return 'critical';
  }
  return remaining <= 5 * 60_000 ? 'soon' : 'normal';
}

/** Contest length in words, e.g. `1 giờ 30 phút`. */
export function formatDuration({ startTime, endTime }: ContestWindow): string {
  const minutes = Math.round((Date.parse(endTime) - Date.parse(startTime)) / 60_000);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) {
    return `${rest} phút`;
  }
  return rest === 0 ? `${hours} giờ` : `${hours} giờ ${rest} phút`;
}
