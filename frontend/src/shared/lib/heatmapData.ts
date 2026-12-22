import type { EloHistoryItem, RecentMatchSummary } from '@/core/types/api';

export type HeatmapMetric = 'match' | 'solved';
export type HeatmapLevel = 0 | 1 | 2 | 3 | 4;

export interface HeatmapDay {
  bin: string;
  count: number;
  date: Date;
  level: HeatmapLevel;
  isFuture?: boolean;
}

export interface HeatmapColumn {
  bin: string;
  weekIndex: number;
  days: HeatmapDay[];
}

export interface HeatmapDataset {
  columns: HeatmapColumn[];
  totalCount: number;
  activeDays: number;
}

const TOTAL_WEEKS = 53;
const DAYS_PER_WEEK = 7;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Creates a local noon Date to eliminate DST/midnight off-by-one shifts. */
function toLocalNoon(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0);
}

function addLocalDays(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta, 12, 0, 0, 0);
}

export function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortViDate(date: Date): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

/**
 * Maps a raw count to intensity levels 0..4, preserving distinct steps even for small datasets.
 */
export function computeIntensityLevel(count: number, maxCount: number): HeatmapLevel {
  if (count <= 0) return 0;
  if (maxCount <= 4) {
    return Math.min(4, count) as HeatmapLevel;
  }
  const bucket = Math.ceil((count / maxCount) * 4);
  return Math.max(1, Math.min(4, bucket)) as HeatmapLevel;
}

function buildCalendarColumns(
  countsByDate: ReadonlyMap<string, number>,
  referenceDate: Date = new Date()
): HeatmapDataset {
  const today = toLocalNoon(referenceDate);
  const windowStart = addLocalDays(today, -364);
  const todayEndOfWeek = addLocalDays(today, 6 - today.getDay());
  const gridStart = addLocalDays(todayEndOfWeek, -(TOTAL_WEEKS * DAYS_PER_WEEK - 1));

  let maxCount = 0;
  let totalCount = 0;
  let activeDays = 0;

  // First pass: measure max/total strictly inside the trailing 365-day window [today-364d, today]
  for (let offset = 0; offset < 365; offset += 1) {
    const day = addLocalDays(windowStart, offset);
    const key = formatLocalDateKey(day);
    const count = countsByDate.get(key) ?? 0;
    if (count > 0) {
      totalCount += count;
      activeDays += 1;
      if (count > maxCount) maxCount = count;
    }
  }

  const columns: HeatmapColumn[] = [];
  const todayKey = formatLocalDateKey(today);
  const windowStartKey = formatLocalDateKey(windowStart);

  for (let w = 0; w < TOTAL_WEEKS; w += 1) {
    const days: HeatmapDay[] = [];
    for (let d = 0; d < DAYS_PER_WEEK; d += 1) {
      const date = addLocalDays(gridStart, w * DAYS_PER_WEEK + d);
      const bin = formatLocalDateKey(date);
      const isFuture = bin > todayKey;
      const inWindow = bin >= windowStartKey && !isFuture;
      const count = inWindow ? (countsByDate.get(bin) ?? 0) : 0;
      const level: HeatmapLevel = inWindow ? computeIntensityLevel(count, maxCount) : 0;

      days.push({
        bin,
        count,
        date,
        level,
        isFuture,
      });
    }

    columns.push({
      bin: days[0].bin,
      weekIndex: w,
      days,
    });
  }

  return { columns, totalCount, activeDays };
}

/**
 * Builds a trailing 53-week Match heatmap dataset, deduplicating matches by `matchId`
 * across `recentMatches` and `eloHistory` (preferring `recentMatches.endedAt`).
 */
export function buildMatchHeatmapDataset(
  eloHistory: ReadonlyArray<EloHistoryItem> = [],
  recentMatches: ReadonlyArray<RecentMatchSummary> = [],
  referenceDate: Date = new Date()
): HeatmapDataset {
  const matchTimestampById = new Map<number, string>();

  for (const item of eloHistory) {
    if (item.createdAt && !matchTimestampById.has(item.matchId)) {
      matchTimestampById.set(item.matchId, item.createdAt);
    }
  }
  for (const match of recentMatches) {
    if (match.endedAt) {
      matchTimestampById.set(match.matchId, match.endedAt);
    }
  }

  const countsByDate = new Map<string, number>();
  for (const iso of matchTimestampById.values()) {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) continue;
    const key = formatLocalDateKey(toLocalNoon(parsed));
    countsByDate.set(key, (countsByDate.get(key) ?? 0) + 1);
  }

  return buildCalendarColumns(countsByDate, referenceDate);
}

/**
 * Builds a trailing 53-week Solved heatmap dataset from optional `YYYY-MM-DD` strings.
 * Returns an honest zero dataset when no backend solved-activity dates are supplied.
 */
export function buildSolvedHeatmapDataset(
  solvedDates: ReadonlyArray<string> = [],
  referenceDate: Date = new Date()
): HeatmapDataset {
  const countsByDate = new Map<string, number>();

  for (const raw of solvedDates) {
    if (!DATE_KEY_PATTERN.test(raw)) continue;
    countsByDate.set(raw, (countsByDate.get(raw) ?? 0) + 1);
  }

  return buildCalendarColumns(countsByDate, referenceDate);
}
