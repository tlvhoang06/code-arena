/**
 * Notifications about newly published problems and new contests. There is no
 * notification endpoint in `docs/api-contract.md`, so they are derived from the problem
 * and contest lists, polled every minute. Read marks stay in this browser.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchRecentProblems } from '@/features/arena';
import {
  fetchContests,
  formatDateTime,
  useRemoteData,
} from '@/features/contest';
import { toast } from '@/shared/ui';

export const POLL_INTERVAL_MS = 60_000;

const CONTESTS_PER_PHASE = 5;
const MAX_STORED_KEYS = 200;

export interface AppNotification {
  /** Stable across polls, e.g. `problem-15`. */
  key: string;
  kind: 'problem' | 'contest';
  title: string;
  href: string;
  detail: string;
}

export const NOTIFICATION_KIND_LABELS: Record<AppNotification['kind'], string> = {
  problem: 'Bài toán mới',
  contest: 'Cuộc thi mới',
};

function readStorageKey(userId: number): string {
  return `codearena.notifications.read.${userId}`;
}

function loadReadKeys(userId: number): string[] {
  try {
    const stored: unknown = JSON.parse(
      window.localStorage.getItem(readStorageKey(userId)) ?? '[]'
    );
    return Array.isArray(stored) ? stored.filter((key) => typeof key === 'string') : [];
  } catch {
    return [];
  }
}

function saveReadKeys(userId: number, keys: string[]): void {
  try {
    window.localStorage.setItem(readStorageKey(userId), JSON.stringify(keys));
  } catch {
    // Storage can be unavailable or full; the marks then only live in memory.
  }
}

async function fetchNotifications(isSampleProblems: boolean): Promise<AppNotification[]> {
  const [active, upcoming, problems] = await Promise.all([
    fetchContests({ status: 'ACTIVE', page: 0, size: CONTESTS_PER_PHASE }),
    fetchContests({ status: 'UPCOMING', page: 0, size: CONTESTS_PER_PHASE }),
    fetchRecentProblems(isSampleProblems),
  ]);

  const contestItems = [...(active.content ?? []), ...(upcoming.content ?? [])].map(
    (contest): AppNotification => ({
      key: `contest-${contest.id}`,
      kind: 'contest',
      title: contest.title,
      href: `/contests/${contest.id}`,
      detail: `Bắt đầu ${formatDateTime(contest.startTime)}`,
    })
  );
  const problemItems = problems.map(
    (problem): AppNotification => ({
      key: `problem-${problem.id}`,
      kind: 'problem',
      title: problem.title,
      href: `/practice/solve/${problem.id}`,
      detail: `Xuất bản ${formatDateTime(problem.createdAt)}`,
    })
  );
  return [...contestItems, ...problemItems];
}

/**
 * The notification list for one user, with read marks. Anything that appears after the
 * first successful load also raises a toast. Mount it with `key={userId}` so switching
 * accounts starts clean.
 */
export function useNotifications(userId: number, isSampleProblems: boolean) {
  const loader = useCallback(
    () => fetchNotifications(isSampleProblems),
    [isSampleProblems]
  );
  const { data, loading, error, reload } = useRemoteData(
    loader,
    'Không thể tải thông báo.'
  );
  const [readKeys, setReadKeys] = useState(() => loadReadKeys(userId));
  const knownKeys = useRef<Set<string> | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => void reload(true), POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [reload]);

  useEffect(() => {
    if (!data) {
      return;
    }
    if (knownKeys.current === null) {
      knownKeys.current = new Set(data.map((item) => item.key));
      return;
    }
    for (const item of data) {
      if (!knownKeys.current.has(item.key)) {
        knownKeys.current.add(item.key);
        toast.info(`${NOTIFICATION_KIND_LABELS[item.kind]}: ${item.title}`, {
          description: item.detail,
        });
      }
    }
  }, [data]);

  const items = data ?? [];
  const unreadKeys = new Set(
    items.map((item) => item.key).filter((key) => !readKeys.includes(key))
  );

  const markAllRead = () => {
    if (unreadKeys.size === 0) {
      return;
    }
    const next = [...readKeys, ...unreadKeys].slice(-MAX_STORED_KEYS);
    setReadKeys(next);
    saveReadKeys(userId, next);
  };

  return { items, unreadKeys, loading, error, reload, markAllRead };
}
