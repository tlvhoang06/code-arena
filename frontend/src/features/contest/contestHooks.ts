import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from './contestApi';

/** Current time, refreshed often enough for a one-second countdown. */
export function useNow(intervalMs = 500): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

interface RemoteState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

/**
 * Loads data with loading/error state and ignores out-of-order responses. A silent
 * reload keeps the current data on screen, even if the request fails.
 * `loader` must be memoized.
 */
export function useRemoteData<T>(loader: () => Promise<T>, fallbackMessage: string) {
  const [state, setState] = useState<RemoteState<T>>({
    data: null,
    loading: true,
    error: null,
  });
  const latestRequest = useRef(0);

  const reload = useCallback(
    async (silent = false) => {
      const request = ++latestRequest.current;
      if (!silent) {
        setState({ data: null, loading: true, error: null });
      }
      try {
        const data = await loader();
        if (request === latestRequest.current) {
          setState({ data, loading: false, error: null });
        }
      } catch (error) {
        if (request === latestRequest.current) {
          setState((previous) =>
            silent && previous.data
              ? { ...previous, loading: false }
              : {
                  data: null,
                  loading: false,
                  error: getErrorMessage(error, fallbackMessage),
                }
          );
        }
      }
    },
    [loader, fallbackMessage]
  );

  useEffect(() => {
    void reload();
  }, [reload]);

  return { ...state, reload };
}

function readStoredDraft(key: string): string {
  try {
    return window.sessionStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

/**
 * A text draft kept in `sessionStorage`, so it survives switching problems, leaving the
 * page and reloading the tab.
 */
export function useDraft(key: string): [string, (value: string) => void] {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const value = drafts[key] ?? readStoredDraft(key);

  const setValue = (next: string) => {
    setDrafts((previous) => ({ ...previous, [key]: next }));
    try {
      window.sessionStorage.setItem(key, next);
    } catch {
      // Storage can be unavailable or full; the draft then only lives in memory.
    }
  };

  return [value, setValue];
}
