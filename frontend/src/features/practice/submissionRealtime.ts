import { Client } from '@stomp/stompjs';
import { ACCESS_TOKEN_STORAGE_KEY } from '@/core/auth';
import { env } from '@/core/env';
import type {
  SubmissionDetail,
  SubmissionStatus,
  SubmissionVerdict,
} from '@/core/types/api';
import { getSubmissionDetail } from './practiceApi';

const TERMINAL_STATUSES = new Set<SubmissionStatus>(['COMPLETED', 'SYSTEM_ERROR']);

export interface SubmissionRealtimeUpdate {
  id: number;
  status: SubmissionStatus;
  verdict?: SubmissionVerdict | null;
  executionTimeMs?: number | null;
  memoryUsedKb?: number | null;
  passedTestCases?: number | null;
  totalTestCases?: number | null;
  compileOutput?: string | null;
  errorMessage?: string | null;
}

export interface SubmissionWatchCallbacks {
  onUpdate: (detail: SubmissionRealtimeUpdate) => void;
  onTimeout: () => void;
  onError?: (err: unknown) => void;
}

const POLL_INTERVAL_MS = 2000;
const MAX_WATCH_MS = 30000;

/**
 * Normalizes `http(s)://` URLs to `ws(s)://` so native WebSocket clients accept `env.wsUrl`.
 */
export function normalizeWsUrl(rawUrl: string): string {
  return rawUrl.replace(/^http(s?):\/\//i, 'ws$1://');
}

interface RawStompSubmissionData {
  submissionId?: number;
  id?: number;
  status?: SubmissionStatus;
  verdict?: SubmissionVerdict | null;
  executionTimeMs?: number | null;
  memoryUsedKb?: number | null;
  passedTestCases?: number | null;
  totalTestCases?: number | null;
  compileOutput?: string | null;
  errorMessage?: string | null;
}

/**
 * Unwraps backend `docs/api-contract.md` §1.7/§9.1 `{ type, serverTime, data }` STOMP frames
 * into normalized partial submission updates.
 */
export function parseSubmissionStompMessage(
  rawBody: string,
  fallbackSubmissionId: number
): SubmissionRealtimeUpdate | null {
  try {
    const parsed = JSON.parse(rawBody) as {
      type?: string;
      data?: RawStompSubmissionData;
    } & RawStompSubmissionData;
    const payload: RawStompSubmissionData =
      parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object'
        ? parsed.data
        : parsed;

    if (!payload || !payload.status) {
      return null;
    }

    return {
      id: payload.submissionId ?? payload.id ?? fallbackSubmissionId,
      status: payload.status,
      ...(payload.verdict !== undefined ? { verdict: payload.verdict } : {}),
      ...(payload.executionTimeMs !== undefined
        ? { executionTimeMs: payload.executionTimeMs }
        : {}),
      ...(payload.memoryUsedKb !== undefined ? { memoryUsedKb: payload.memoryUsedKb } : {}),
      ...(payload.passedTestCases !== undefined
        ? { passedTestCases: payload.passedTestCases }
        : {}),
      ...(payload.totalTestCases !== undefined
        ? { totalTestCases: payload.totalTestCases }
        : {}),
      ...(payload.compileOutput !== undefined ? { compileOutput: payload.compileOutput } : {}),
      ...(payload.errorMessage !== undefined ? { errorMessage: payload.errorMessage } : {}),
    };
  } catch {
    return null;
  }
}

/**
 * Watches an async submission via STOMP `/topic/submission/{id}` with automatic 2s/30s fallback polling.
 * Returns a cleanup handle that cancels both WebSocket and polling timers immediately on unmount.
 */
export function watchSubmission(
  submissionId: number,
  callbacks: SubmissionWatchCallbacks
): () => void {
  let disposed = false;
  let pollTimer: number | null = null;
  let timeoutTimer: number | null = null;
  let stompClient: Client | null = null;

  const stopAll = () => {
    if (disposed) {
      return;
    }
    disposed = true;
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
    if (timeoutTimer !== null) {
      window.clearTimeout(timeoutTimer);
      timeoutTimer = null;
    }
    if (stompClient) {
      const clientToStop = stompClient;
      stompClient = null;
      void clientToStop.deactivate().catch(() => {
        // Ignore cleanup close errors
      });
    }
  };

  const handleDetail = (detail: SubmissionRealtimeUpdate | SubmissionDetail, fromStomp = false) => {
    if (disposed) {
      return;
    }
    callbacks.onUpdate(detail);
    if (TERMINAL_STATUSES.has(detail.status)) {
      const needsCompileHydration =
        fromStomp &&
        detail.verdict !== 'ACCEPTED' &&
        detail.compileOutput === undefined &&
        detail.errorMessage === undefined;

      stopAll();

      if (needsCompileHydration) {
        // Fetch once to recover compileOutput/errorMessage omitted from STOMP §9.1 broadcasts
        void getSubmissionDetail(submissionId)
          .then((fullDetail) => {
            callbacks.onUpdate(fullDetail);
          })
          .catch(() => {
            // Keep STOMP terminal verdict already displayed
          });
      }
    }
  };

  const pollOnce = async () => {
    if (disposed) {
      return;
    }
    try {
      const detail = await getSubmissionDetail(submissionId);
      handleDetail(detail, false);
    } catch (err) {
      if (!disposed) {
        callbacks.onError?.(err);
      }
    }
  };

  let token: string | null = null;
  try {
    token = localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
  } catch {
    token = null;
  }

  const mockApiActive =
    import.meta.env.DEV &&
    import.meta.env.MODE !== 'test' &&
    typeof window !== 'undefined' &&
    window.sessionStorage.getItem('codearena_dev_mock_api') === '1';

  if (!mockApiActive) {
    try {
      const client = new Client({
        brokerURL: normalizeWsUrl(env.wsUrl),
        reconnectDelay: 0,
        connectHeaders: token ? { Authorization: `Bearer ${token}` } : {},
        onConnect: () => {
          if (disposed) return;
          client.subscribe(`/topic/submission/${submissionId}`, (message) => {
            if (disposed || !message.body) return;
            const update = parseSubmissionStompMessage(message.body, submissionId);
            if (update) {
              handleDetail(update, true);
            }
          });
        },
        onStompError: () => {
          // Fallback polling stays active
        },
        onWebSocketError: () => {
          // Fallback polling stays active
        },
      });
      stompClient = client;
      client.activate();
    } catch {
      // WebSocket unsupported in test/restricted environments; polling handles updates
    }
  }

  pollTimer = window.setInterval(() => {
    void pollOnce();
  }, POLL_INTERVAL_MS);

  timeoutTimer = window.setTimeout(() => {
    if (disposed) return;
    stopAll();
    callbacks.onTimeout();
  }, MAX_WATCH_MS);

  return stopAll;
}
