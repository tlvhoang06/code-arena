import { Client } from '@stomp/stompjs';
import { env } from '@/core/env';

/**
 * Standard STOMP envelope defined in `docs/api-contract.md` §1.7 & §9.
 */
export interface StompEnvelope<T = unknown> {
  type: string;
  serverTime: string;
  data: T;
}

export interface StompTopicSubscriptionOptions<T> {
  destination: string;
  getAccessToken?: () => string | null;
  fallbackPollMs: number;
  fallbackDelayMs?: number;
  onMessage: (envelope: StompEnvelope<T>) => void;
  onPoll: () => void | Promise<void>;
  onResync?: () => void;
  onConnectionChange?: (connected: boolean) => void;
  disableSocket?: boolean;
}

/**
 * Normalizes `http(s)://` URLs to `ws(s)://` so native WebSocket clients accept `env.wsUrl`.
 */
export function normalizeWsUrl(rawUrl: string): string {
  return rawUrl.replace(/^http(s?):\/\//i, 'ws$1://');
}

/**
 * Parses a raw STOMP frame body into a validated `StompEnvelope<T>`.
 * Returns `null` for malformed JSON or missing required envelope fields.
 */
export function parseStompEnvelope<T = unknown>(rawBody: string): StompEnvelope<T> | null {
  try {
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const candidate = parsed as Partial<StompEnvelope<T>>;
    if (typeof candidate.type !== 'string' || candidate.type.trim().length === 0) {
      return null;
    }
    if (typeof candidate.serverTime !== 'string' || !('data' in candidate)) {
      return null;
    }
    return {
      type: candidate.type,
      serverTime: candidate.serverTime,
      data: candidate.data as T,
    };
  } catch {
    return null;
  }
}

/**
 * Subscribes to a backend STOMP destination with automatic fallback to REST polling when
 * the broker is unavailable (e.g. `@EnableWebSocketMessageBroker` not yet enabled on `main`).
 * Also triggers `onResync` on reconnect, browser `online`, and tab visibility return.
 */
export function createStompTopicSubscription<T = unknown>(
  options: StompTopicSubscriptionOptions<T>
): () => void {
  const {
    destination,
    getAccessToken,
    fallbackPollMs,
    fallbackDelayMs = 1500,
    onMessage,
    onPoll,
    onResync,
    onConnectionChange,
    disableSocket = false,
  } = options;

  let disposed = false;
  let hasConnectedOnce = false;
  let pollTimer: number | null = null;
  let fallbackTimer: number | null = null;
  let client: Client | null = null;

  const stopPolling = () => {
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
  };

  const clearFallbackTimer = () => {
    if (fallbackTimer !== null) {
      window.clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
  };

  const startPolling = () => {
    if (disposed || pollTimer !== null || fallbackPollMs <= 0) {
      return;
    }
    pollTimer = window.setInterval(() => {
      if (!disposed) {
        void onPoll();
      }
    }, fallbackPollMs);
  };

  const triggerResync = () => {
    if (disposed) {
      return;
    }
    if (onResync) {
      onResync();
    } else {
      void onPoll();
    }
  };

  const handleOnline = () => {
    triggerResync();
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      triggerResync();
    }
  };

  window.addEventListener('online', handleOnline);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  const token = getAccessToken?.() ?? null;
  const shouldUseSocket =
    !disableSocket &&
    import.meta.env.MODE !== 'test' &&
    Boolean(token) &&
    typeof WebSocket !== 'undefined';

  if (!shouldUseSocket) {
    onConnectionChange?.(false);
    startPolling();
  } else {
    fallbackTimer = window.setTimeout(() => {
      fallbackTimer = null;
      if (!disposed && !client?.connected) {
        onConnectionChange?.(false);
        startPolling();
      }
    }, fallbackDelayMs);

    try {
      client = new Client({
        brokerURL: normalizeWsUrl(env.wsUrl),
        connectHeaders: token ? { Authorization: `Bearer ${token}` } : {},
        reconnectDelay: 5000,
        heartbeatIncoming: 10000,
        heartbeatOutgoing: 10000,
        debug: () => undefined,
        onConnect: () => {
          if (disposed) {
            return;
          }
          clearFallbackTimer();
          stopPolling();
          onConnectionChange?.(true);

          client?.subscribe(destination, (frame) => {
            const envelope = parseStompEnvelope<T>(frame.body);
            if (envelope) {
              onMessage(envelope);
            }
          });

          if (hasConnectedOnce) {
            // Contract §4.7: reload REST snapshot after every reconnect.
            triggerResync();
          }
          hasConnectedOnce = true;
        },
        onStompError: () => {
          clearFallbackTimer();
          onConnectionChange?.(false);
          startPolling();
          if (client) {
            const clientToStop = client;
            client = null;
            void clientToStop.deactivate();
          }
        },
        onWebSocketError: () => {
          clearFallbackTimer();
          onConnectionChange?.(false);
          startPolling();
        },
        onWebSocketClose: () => {
          if (!disposed) {
            clearFallbackTimer();
            onConnectionChange?.(false);
            startPolling();
          }
        },
      });
      client.activate();
    } catch {
      clearFallbackTimer();
      onConnectionChange?.(false);
      startPolling();
    }
  }

  return () => {
    disposed = true;
    clearFallbackTimer();
    stopPolling();
    window.removeEventListener('online', handleOnline);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    if (client) {
      void client.deactivate();
      client = null;
    }
  };
}
