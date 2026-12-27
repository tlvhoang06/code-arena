import { afterEach, describe, expect, it, vi } from 'vitest';

const stompTracker = vi.hoisted(() => ({
  activatedCount: 0,
  deactivatedCount: 0,
  lastOnStompError: null as (() => void) | null,
  lastOnWebSocketClose: null as (() => void) | null,
  reset() {
    this.activatedCount = 0;
    this.deactivatedCount = 0;
    this.lastOnStompError = null;
    this.lastOnWebSocketClose = null;
  },
}));

vi.mock('@stomp/stompjs', () => ({
  Client: class MockStompClient {
    connected = false;
    constructor(opts?: {
      onStompError?: () => void;
      onWebSocketClose?: () => void;
    }) {
      stompTracker.lastOnStompError = opts?.onStompError ?? null;
      stompTracker.lastOnWebSocketClose = opts?.onWebSocketClose ?? null;
    }
    activate() {
      stompTracker.activatedCount += 1;
    }
    subscribe() {
      return { unsubscribe: vi.fn() };
    }
    async deactivate() {
      stompTracker.deactivatedCount += 1;
    }
  },
}));

import {
  createStompTopicSubscription,
  measureClockOffset,
  normalizeWsUrl,
  parseStompEnvelope,
} from './index';

describe('core/realtime', () => {
  afterEach(() => {
    stompTracker.reset();
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('normalizes http(s) WebSocket URLs cleanly', () => {
    expect(normalizeWsUrl('http://localhost:8080/ws')).toBe('ws://localhost:8080/ws');
    expect(normalizeWsUrl('https://arena.example.com/ws')).toBe('wss://arena.example.com/ws');
    expect(normalizeWsUrl('wss://arena.example.com/ws')).toBe('wss://arena.example.com/ws');
  });

  it('parses valid STOMP envelopes and rejects malformed frames', () => {
    const valid = parseStompEnvelope<{ matchId: number }>(
      JSON.stringify({
        type: 'MATCH_FOUND',
        serverTime: '2026-12-26T03:00:00Z',
        data: { matchId: 42 },
      })
    );
    expect(valid).toEqual({
      type: 'MATCH_FOUND',
      serverTime: '2026-12-26T03:00:00Z',
      data: { matchId: 42 },
    });

    expect(parseStompEnvelope('not-json')).toBeNull();
    expect(parseStompEnvelope('[]')).toBeNull();
    expect(parseStompEnvelope(JSON.stringify({ type: '', serverTime: 'x', data: {} }))).toBeNull();
    expect(parseStompEnvelope(JSON.stringify({ type: 'MATCH_FOUND', serverTime: 'x' }))).toBeNull();
  });

  it('computes server clock offset from round-trip midpoint', () => {
    const serverIso = '2026-12-26T03:00:10.000Z';
    const serverMs = Date.parse(serverIso);
    const sentAt = serverMs - 2100;
    const receivedAt = serverMs - 1900; // midpoint = serverMs - 2000 → offset = +2000ms
    expect(measureClockOffset(serverIso, sentAt, receivedAt)).toBe(2000);
    expect(measureClockOffset('invalid-date', sentAt, receivedAt)).toBeNull();
    expect(measureClockOffset(null, sentAt, receivedAt)).toBeNull();
  });

  it('falls back to REST polling, resyncs on visibility return, and cleans up on unsubscribe', () => {
    vi.useFakeTimers();
    const onPoll = vi.fn();
    const onResync = vi.fn();
    const onConnectionChange = vi.fn();

    const unsubscribe = createStompTopicSubscription({
      destination: '/user/queue/matchmaking',
      fallbackPollMs: 1000,
      onMessage: vi.fn(),
      onPoll,
      onResync,
      onConnectionChange,
      disableSocket: true,
    });

    expect(onConnectionChange).toHaveBeenCalledWith(false);
    vi.advanceTimersByTime(3100);
    expect(onPoll).toHaveBeenCalledTimes(3);

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('online'));
    expect(onResync).toHaveBeenCalledTimes(2);

    unsubscribe();
    vi.advanceTimersByTime(3000);
    expect(onPoll).toHaveBeenCalledTimes(3);
  });

  it('deactivates STOMP client on broker ERROR frame but keeps reconnect on WebSocket close', () => {
    vi.useFakeTimers();
    vi.stubEnv('MODE', 'production');
    vi.stubGlobal('WebSocket', class MockWebSocket {});

    const onPoll = vi.fn();
    const onConnectionChange = vi.fn();

    const unsubscribe = createStompTopicSubscription({
      destination: '/topic/match/42',
      getAccessToken: () => 'jwt-token',
      fallbackPollMs: 1000,
      onMessage: vi.fn(),
      onPoll,
      onConnectionChange,
    });

    expect(stompTracker.activatedCount).toBe(1);
    expect(stompTracker.lastOnWebSocketClose).toBeTypeOf('function');
    expect(stompTracker.lastOnStompError).toBeTypeOf('function');

    // Transient WebSocket close should fall back to polling WITHOUT deactivating reconnects.
    stompTracker.lastOnWebSocketClose?.();
    expect(stompTracker.deactivatedCount).toBe(0);
    expect(onConnectionChange).toHaveBeenCalledWith(false);

    // STOMP ERROR frame (e.g. expired JWT / 403) must deactivate client immediately.
    stompTracker.lastOnStompError?.();
    expect(stompTracker.deactivatedCount).toBe(1);

    vi.advanceTimersByTime(2100);
    expect(onPoll).toHaveBeenCalledTimes(2);

    // Unsubscribing afterwards must not double-deactivate and must stop polling.
    unsubscribe();
    expect(stompTracker.deactivatedCount).toBe(1);

    vi.advanceTimersByTime(3000);
    expect(onPoll).toHaveBeenCalledTimes(2);
  });
});
