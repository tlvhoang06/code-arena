import { Client } from '@stomp/stompjs';
import { ACCESS_TOKEN_STORAGE_KEY } from '@/core/auth';
import { env } from '@/core/env';
import type { SubmissionDetail, SubmissionStatus } from '@/core/types/api';
import { getSubmissionDetail } from './practiceApi';

const TERMINAL_STATUSES = new Set<SubmissionStatus>(['COMPLETED', 'SYSTEM_ERROR']);

export interface SubmissionWatchCallbacks {
  onUpdate: (detail: SubmissionDetail) => void;
  onTimeout: () => void;
  onError?: (err: unknown) => void;
}

const POLL_INTERVAL_MS = 2000;
const MAX_WATCH_MS = 30000;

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

  const handleDetail = (detail: SubmissionDetail) => {
    if (disposed) {
      return;
    }
    callbacks.onUpdate(detail);
    if (TERMINAL_STATUSES.has(detail.status)) {
      stopAll();
    }
  };

  const pollOnce = async () => {
    if (disposed) {
      return;
    }
    try {
      const detail = await getSubmissionDetail(submissionId);
      handleDetail(detail);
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
        brokerURL: env.wsUrl,
        reconnectDelay: 0,
        connectHeaders: token ? { Authorization: `Bearer ${token}` } : {},
        onConnect: () => {
          if (disposed) return;
          client.subscribe(`/topic/submission/${submissionId}`, (message) => {
            if (disposed || !message.body) return;
            try {
              const payload = JSON.parse(message.body) as SubmissionDetail;
              handleDetail(payload);
            } catch {
              // Ignore malformed STOMP frames; polling remains active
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
