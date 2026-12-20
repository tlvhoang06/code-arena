export const LOCAL_STREAK_DAYS_STORAGE_KEY = 'codearena_activity_days_v1';

export type DayActivityState = 'done' | 'today' | 'missed' | 'upcoming';

export interface WeekDayItem {
  label: string;
  state: DayActivityState;
}

export interface LocalStreakSnapshot {
  streakCount: number;
  weekDays: WeekDayItem[];
}

const WEEK_LABELS = ['2', '3', '4', '5', '6', '7', 'CN'] as const;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function formatLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addLocalDays(date: Date, deltaDays: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + deltaDays);
  return next;
}

function readRecordedDateKeys(): Set<string> {
  if (typeof window === 'undefined') {
    return new Set();
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_STREAK_DAYS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(
      parsed.filter((item): item is string => typeof item === 'string' && DATE_KEY_PATTERN.test(item))
    );
  } catch {
    return new Set();
  }
}

/**
 * Computes an honest local streak snapshot from `localStorage` (`YYYY-MM-DD` keys).
 * Defaults to `0` streak and zero completed days when no local activity has been recorded.
 */
export function readLocalStreakSnapshot(now: Date = new Date()): LocalStreakSnapshot {
  const recorded = readRecordedDateKeys();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayKey = formatLocalDateKey(today);

  // Convert JS Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const mondayOffset = (today.getDay() + 6) % 7;
  const monday = addLocalDays(today, -mondayOffset);

  const weekDays: WeekDayItem[] = WEEK_LABELS.map((label, index) => {
    const dayDate = addLocalDays(monday, index);
    const dayKey = formatLocalDateKey(dayDate);

    if (recorded.has(dayKey)) {
      return { label, state: 'done' };
    }
    if (index === mondayOffset) {
      return { label, state: 'today' };
    }
    if (index < mondayOffset) {
      return { label, state: 'missed' };
    }
    return { label, state: 'upcoming' };
  });

  let streakCount = 0;
  let cursor = recorded.has(todayKey) ? today : addLocalDays(today, -1);
  while (recorded.has(formatLocalDateKey(cursor))) {
    streakCount += 1;
    cursor = addLocalDays(cursor, -1);
  }

  return { streakCount, weekDays };
}
