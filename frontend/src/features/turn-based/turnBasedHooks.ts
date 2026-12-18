import { useCallback, useEffect, useRef, useState } from 'react';
import type { TurnBasedApi } from './turnBasedApi';
import { measureClockOffset } from './turnState';

/** Contract 7.2.3: heartbeat every 10 seconds for the whole match, waiting turns included. */
export const HEARTBEAT_INTERVAL_MS = 10_000;

/**
 * Server clock: `Date.now()` corrected by the offset measured from `serverTime` values.
 * `now` ticks every `tickMs`; `syncFromServer` feeds one more measurement.
 */
export function useServerClock(tickMs = 250) {
  const [offset, setOffset] = useState(0);
  const [localNow, setLocalNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setLocalNow(Date.now()), tickMs);
    return () => window.clearInterval(timer);
  }, [tickMs]);

  const syncFromServer = useCallback(
    (serverTime: string, sentAt: number, receivedAt: number) => {
      const measured = measureClockOffset(serverTime, sentAt, receivedAt);
      if (measured !== null) {
        setOffset(measured);
      }
    },
    []
  );

  return { now: localNow + offset, offset, syncFromServer };
}

/**
 * Heartbeat and tab-leave reporting while the match is in progress (contract 7.2.3,
 * 7.2.4). Failures are ignored: the next beat retries, and a `409` only means the match
 * just ended. Every heartbeat answer also re-measures the server clock.
 */
export function useMatchPresence(
  api: TurnBasedApi,
  matchId: number,
  active: boolean,
  onServerTime: (serverTime: string, sentAt: number, receivedAt: number) => void
): void {
  const onServerTimeRef = useRef(onServerTime);
  useEffect(() => {
    onServerTimeRef.current = onServerTime;
  }, [onServerTime]);

  useEffect(() => {
    if (!active) {
      return undefined;
    }
    let disposed = false;

    const beat = async () => {
      const sentAt = Date.now();
      try {
        const response = await api.heartbeat(matchId);
        if (!disposed) {
          onServerTimeRef.current(response.serverTime, sentAt, Date.now());
        }
      } catch {
        // Retried by the next beat.
      }
    };

    const onVisibilityChange = () => {
      const leaving = document.visibilityState === 'hidden';
      api.tabLeave(matchId, leaving ? 'LEAVE' : 'RETURN').catch(() => undefined);
      if (!leaving) {
        void beat();
      }
    };

    void beat();
    const timer = window.setInterval(() => void beat(), HEARTBEAT_INTERVAL_MS);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [api, matchId, active]);
}

function readStoredDraft(key: string): string {
  try {
    return window.sessionStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

/** Source code kept in `sessionStorage`, so a reload or reconnect does not lose it. */
export function useDraft(key: string): [string, (value: string) => void] {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const value = drafts[key] ?? readStoredDraft(key);

  const setValue = useCallback(
    (next: string) => {
      setDrafts((previous) => ({ ...previous, [key]: next }));
      try {
        window.sessionStorage.setItem(key, next);
      } catch {
        // Storage can be unavailable or full; the draft then only lives in memory.
      }
    },
    [key]
  );

  return [value, setValue];
}
