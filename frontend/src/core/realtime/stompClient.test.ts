import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createStompTopicSubscription,
  measureClockOffset,
  normalizeWsUrl,
  parseStompEnvelope,
} from './index';

describe('core/realtime', () => {
  afterEach(() => {
    vi.useRealTimers();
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
});
