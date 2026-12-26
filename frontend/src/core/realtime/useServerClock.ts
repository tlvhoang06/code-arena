import { useCallback, useEffect, useState } from 'react';

/**
 * Estimates `serverNow - clientNow` in milliseconds using the midpoint of the REST round-trip.
 * Returns `null` when the server timestamp cannot be parsed.
 */
export function measureClockOffset(
  serverTimeIso: string | null | undefined,
  sentAtMs: number,
  receivedAtMs: number
): number | null {
  if (!serverTimeIso) {
    return null;
  }
  const serverMs = Date.parse(serverTimeIso);
  if (!Number.isFinite(serverMs)) {
    return null;
  }
  const midpoint = Math.round((sentAtMs + receivedAtMs) / 2);
  return serverMs - midpoint;
}

/**
 * Server-synchronized wall clock (`Date.now() + offset`). Ticks every `tickMs` so countdown
 * displays stay aligned with backend UTC deadlines across client clock skew.
 */
export function useServerClock(tickMs = 250) {
  const [offset, setOffset] = useState(0);
  const [localNow, setLocalNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setLocalNow(Date.now());
    }, tickMs);
    return () => window.clearInterval(timer);
  }, [tickMs]);

  const syncFromServer = useCallback(
    (serverTimeIso: string | null | undefined, sentAtMs: number, receivedAtMs: number) => {
      const measured = measureClockOffset(serverTimeIso, sentAtMs, receivedAtMs);
      if (measured !== null) {
        setOffset(measured);
      }
    },
    []
  );

  return {
    now: localNow + offset,
    offset,
    syncFromServer,
  };
}
