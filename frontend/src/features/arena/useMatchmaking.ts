import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiClientError } from '@/core/api/httpClient';
import { useServerClock } from '@/core/realtime';
import type {
  ActiveMatchOpponent,
  ActiveSessionResponse,
  AuthUser,
  MatchDetail,
  MatchMode,
} from '@/core/types/api';
import {
  computeEloTolerance,
  createMockMatchmakingApi,
  httpMatchmakingApi,
  isMatchMockFlagEnabled,
  type MatchCancelledStompData,
  type MatchFoundStompData,
  type MatchmakingApi,
  type MatchStartedStompData,
  type PlayerReadyStompData,
  type QueueExpiredStompData,
} from './matchmakingApi';

export type MatchmakingPhase =
  | 'idle'
  | 'joining'
  | 'searching'
  | 'matched'
  | 'expired'
  | 'cancelled'
  | 'error';

export interface QueueState {
  queueId: number | null;
  eloRating: number;
  joinedAtMs: number;
  expiresAtMs: number | null;
  serverTolerance: number;
}

export interface MatchedState {
  matchId: number;
  mode: MatchMode;
  readyDeadlineAt: string;
  opponent: ActiveMatchOpponent | null;
  myReady: boolean;
  opponentReady: boolean;
  bothReady: boolean;
}

export interface UseMatchmakingOptions {
  user: AuthUser | null;
  enabled: boolean;
  isDevMockSession?: boolean;
  apiOverride?: MatchmakingApi;
}

function getApiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError && err.message.trim().length > 0) {
    return err.message;
  }
  return fallback;
}

function extractOpponent(detail: MatchDetail, myUserId: number): {
  opponent: ActiveMatchOpponent;
  myReady: boolean;
  opponentReady: boolean;
} {
  const isPlayerA = detail.playerA.id === myUserId;
  const self = isPlayerA ? detail.playerA : detail.playerB;
  const other = isPlayerA ? detail.playerB : detail.playerA;
  return {
    opponent: {
      id: other.id,
      displayName: other.displayName || `Đấu thủ #${other.id}`,
      eloRating: other.eloRating,
    },
    myReady: self.isReady,
    opponentReady: other.isReady,
  };
}

/**
 * Manages the Arena matchmaking lifecycle (`join → searching → MATCH_FOUND 15s → ready → IN_PROGRESS`),
 * active-session F5 recovery, and STOMP-with-REST-polling fallback synchronization.
 */
export function useMatchmaking({
  user,
  enabled,
  isDevMockSession = false,
  apiOverride,
}: UseMatchmakingOptions) {
  const api = useMemo<MatchmakingApi>(() => {
    if (apiOverride) {
      return apiOverride;
    }
    if ((isMatchMockFlagEnabled || isDevMockSession) && user) {
      return createMockMatchmakingApi({
        id: user.id,
        displayName: user.displayName,
        eloRating: user.eloRating,
      });
    }
    return httpMatchmakingApi;
  }, [apiOverride, isDevMockSession, user?.displayName, user?.eloRating, user?.id]);

  const clock = useServerClock(250);
  const [phase, setPhase] = useState<MatchmakingPhase>('idle');
  const [activeSession, setActiveSession] = useState<ActiveSessionResponse | null>(null);
  const [queueState, setQueueState] = useState<QueueState | null>(null);
  const [matchedState, setMatchedState] = useState<MatchedState | null>(null);
  const [cancelReason, setCancelReason] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [readySubmitting, setReadySubmitting] = useState(false);
  const [startedMatchId, setStartedMatchId] = useState<number | null>(null);

  const isMountedRef = useRef(true);
  const myUserIdRef = useRef<number | null>(user?.id ?? null);
  myUserIdRef.current = user?.id ?? null;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const hydrateMatchedFromDetail = useCallback(
    async (matchId: number, fallbackDeadline?: string | null) => {
      try {
        const detail = await api.getMatchDetail(matchId);
        if (!isMountedRef.current) {
          return;
        }
        const myId = myUserIdRef.current;
        if (detail.status === 'IN_PROGRESS') {
          setStartedMatchId(detail.id);
          return;
        }
        if (detail.status === 'CANCELLED') {
          setCancelReason('READY_TIMEOUT');
          setMatchedState(null);
          setPhase('cancelled');
          return;
        }
        if (detail.status === 'READY' && myId !== null) {
          const { opponent, myReady, opponentReady } = extractOpponent(detail, myId);
          setMatchedState({
            matchId: detail.id,
            mode: detail.mode,
            readyDeadlineAt: detail.readyDeadlineAt ?? fallbackDeadline ?? new Date().toISOString(),
            opponent,
            myReady,
            opponentReady,
            bothReady: myReady && opponentReady,
          });
          setPhase('matched');
        }
      } catch {
        // Keep existing modal state; next poll/event will retry.
      }
    },
    [api]
  );

  const refreshActiveSession = useCallback(async () => {
    if (!enabled || !user) {
      setActiveSession(null);
      return;
    }
    const sentAt = Date.now();
    try {
      const session = await api.getActiveSession();
      if (!isMountedRef.current) {
        return;
      }
      clock.syncFromServer(session.serverTime, sentAt, Date.now());
      setActiveSession(session);

      if (session.match?.status === 'READY') {
        setMatchedState({
          matchId: session.match.id,
          mode: session.match.mode,
          readyDeadlineAt: session.match.readyDeadlineAt ?? new Date().toISOString(),
          opponent: session.match.opponent,
          myReady: false,
          opponentReady: false,
          bothReady: false,
        });
        setPhase('matched');
        void hydrateMatchedFromDetail(session.match.id, session.match.readyDeadlineAt);
      }
    } catch {
      if (isMountedRef.current) {
        setActiveSession(null);
      }
    }
  }, [api, clock.syncFromServer, enabled, hydrateMatchedFromDetail, user]);

  useEffect(() => {
    void refreshActiveSession();
  }, [refreshActiveSession]);

  const startQueue = useCallback(async () => {
    if (!user) {
      return;
    }
    setErrorMessage(null);
    setCancelReason(null);
    setStartedMatchId(null);
    setPhase('joining');

    try {
      const res = await api.joinQueue();
      if (!isMountedRef.current) {
        return;
      }
      const joinedAtMs = Date.parse(res.joinedAt);
      const expiresAtMs = Date.parse(res.expiresAt);
      setQueueState({
        queueId: res.queueId,
        eloRating: res.eloRating,
        joinedAtMs: Number.isFinite(joinedAtMs) ? joinedAtMs : Date.now(),
        expiresAtMs: Number.isFinite(expiresAtMs) ? expiresAtMs : null,
        serverTolerance: res.currentTolerance,
      });

      if (res.status === 'MATCHED' && res.matchId) {
        setMatchedState({
          matchId: res.matchId,
          mode: 'SOLO_RANKED',
          readyDeadlineAt: new Date(Date.now() + 15000).toISOString(),
          opponent: null,
          myReady: false,
          opponentReady: false,
          bothReady: false,
        });
        setPhase('matched');
        void hydrateMatchedFromDetail(res.matchId);
        return;
      }

      setPhase('searching');
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      if (err instanceof ApiClientError && err.status === 409) {
        setErrorMessage(err.message || 'Bạn đang ở trong một trận đấu hoặc phòng riêng khác.');
        void refreshActiveSession();
      } else {
        setErrorMessage(getApiErrorMessage(err, 'Không thể tham gia hàng chờ tìm trận.'));
      }
      setPhase('error');
    }
  }, [api, hydrateMatchedFromDetail, refreshActiveSession, user]);

  const cancelQueue = useCallback(async () => {
    try {
      await api.leaveQueue();
    } catch {
      // Idempotent exit: always close modal cleanly if already cancelled/expired.
    }
    if (!isMountedRef.current) {
      return;
    }
    setQueueState(null);
    setPhase('idle');
  }, [api]);

  const confirmReady = useCallback(async () => {
    if (!matchedState || readySubmitting || matchedState.myReady) {
      return;
    }
    setReadySubmitting(true);
    setErrorMessage(null);
    try {
      const res = await api.confirmReady(matchedState.matchId);
      if (!isMountedRef.current) {
        return;
      }
      setMatchedState((prev) =>
        prev
          ? {
              ...prev,
              myReady: true,
              opponentReady: res.bothReady ? true : prev.opponentReady,
              bothReady: res.bothReady,
              readyDeadlineAt: res.readyDeadlineAt ?? prev.readyDeadlineAt,
            }
          : prev
      );
      if (res.bothReady) {
        setStartedMatchId(matchedState.matchId);
      }
    } catch (err: unknown) {
      if (!isMountedRef.current) {
        return;
      }
      if (err instanceof ApiClientError && err.status === 409) {
        setCancelReason('READY_TIMEOUT');
        setMatchedState(null);
        setPhase('cancelled');
      } else {
        setErrorMessage(getApiErrorMessage(err, 'Không thể xác nhận sẵn sàng.'));
      }
    } finally {
      if (isMountedRef.current) {
        setReadySubmitting(false);
      }
    }
  }, [api, matchedState, readySubmitting]);

  const dismissModal = useCallback(() => {
    setErrorMessage(null);
    setCancelReason(null);
    setQueueState(null);
    setMatchedState(null);
    setPhase('idle');
  }, []);

  // Poll / subscribe queue status while searching.
  useEffect(() => {
    if (phase !== 'searching') {
      return undefined;
    }

    const pollQueue = async () => {
      try {
        const res = await api.getQueueStatus();
        if (!isMountedRef.current) {
          return;
        }
        if (res.status === 'MATCHED' && res.matchId) {
          setMatchedState({
            matchId: res.matchId,
            mode: 'SOLO_RANKED',
            readyDeadlineAt: res.readyDeadlineAt ?? new Date(Date.now() + 15000).toISOString(),
            opponent: null,
            myReady: false,
            opponentReady: false,
            bothReady: false,
          });
          setPhase('matched');
          void hydrateMatchedFromDetail(res.matchId, res.readyDeadlineAt);
          return;
        }
        if (res.status === 'EXPIRED') {
          setQueueState(null);
          setPhase('expired');
          return;
        }
        if (!res.inQueue) {
          setQueueState(null);
          setPhase('idle');
          return;
        }
        setQueueState((prev) => ({
          queueId: res.queueId ?? prev?.queueId ?? null,
          eloRating: res.eloRating ?? prev?.eloRating ?? user?.eloRating ?? 1200,
          joinedAtMs:
            res.joinedAt && Number.isFinite(Date.parse(res.joinedAt))
              ? Date.parse(res.joinedAt)
              : (prev?.joinedAtMs ?? Date.now()),
          expiresAtMs:
            res.expiresAt && Number.isFinite(Date.parse(res.expiresAt))
              ? Date.parse(res.expiresAt)
              : (prev?.expiresAtMs ?? null),
          serverTolerance: res.currentTolerance ?? prev?.serverTolerance ?? 100,
        }));
      } catch {
        // Retry silently on the next polling tick.
      }
    };

    const unsubscribe = api.subscribeQueue({
      onMessage: (envelope) => {
        if (!isMountedRef.current) {
          return;
        }
        clock.syncFromServer(envelope.serverTime, Date.now(), Date.now());
        if (envelope.type === 'MATCH_FOUND') {
          const data = envelope.data as MatchFoundStompData;
          setMatchedState({
            matchId: data.matchId,
            mode: data.mode,
            readyDeadlineAt: data.readyDeadlineAt,
            opponent: data.opponent,
            myReady: false,
            opponentReady: false,
            bothReady: false,
          });
          setPhase('matched');
          return;
        }
        if (envelope.type === 'QUEUE_EXPIRED') {
          const _expired = envelope.data as QueueExpiredStompData;
          void _expired;
          setQueueState(null);
          setPhase('expired');
        }
      },
      onPoll: pollQueue,
    });

    return unsubscribe;
  }, [api, clock.syncFromServer, hydrateMatchedFromDetail, phase, user?.eloRating]);

  // Poll / subscribe Ready Check state while matched.
  useEffect(() => {
    if (phase !== 'matched' || !matchedState) {
      return undefined;
    }

    const activeMatchId = matchedState.matchId;
    const pollMatch = async () => {
      await hydrateMatchedFromDetail(activeMatchId, matchedState.readyDeadlineAt);
    };

    const unsubscribe = api.subscribeMatch(activeMatchId, {
      onMessage: (envelope) => {
        if (!isMountedRef.current) {
          return;
        }
        clock.syncFromServer(envelope.serverTime, Date.now(), Date.now());
        if (envelope.type === 'PLAYER_READY') {
          const data = envelope.data as PlayerReadyStompData;
          const isMe = data.userId === myUserIdRef.current;
          setMatchedState((prev) =>
            prev
              ? {
                  ...prev,
                  myReady: isMe ? true : prev.myReady,
                  opponentReady: !isMe ? true : prev.opponentReady,
                  bothReady: data.bothReady,
                }
              : prev
          );
          if (data.bothReady) {
            setStartedMatchId(data.matchId);
          }
          return;
        }
        if (envelope.type === 'MATCH_STARTED') {
          const data = envelope.data as MatchStartedStompData;
          setStartedMatchId(data.matchId);
          return;
        }
        if (envelope.type === 'MATCH_CANCELLED') {
          const data = envelope.data as MatchCancelledStompData;
          setCancelReason(data.reason || 'READY_TIMEOUT');
          setMatchedState(null);
          setPhase('cancelled');
        }
      },
      onPoll: pollMatch,
    });

    return unsubscribe;
  }, [api, clock.syncFromServer, hydrateMatchedFromDetail, matchedState?.matchId, phase]);

  const elapsedSeconds = queueState
    ? Math.max(0, Math.floor((clock.now - queueState.joinedAtMs) / 1000))
    : 0;
  const effectiveTolerance = queueState
    ? Math.max(queueState.serverTolerance, computeEloTolerance(elapsedSeconds))
    : 100;

  return {
    isMock: api.isMock,
    phase,
    activeSession,
    queueState: queueState
      ? {
          ...queueState,
          elapsedSeconds,
          tolerance: effectiveTolerance,
        }
      : null,
    matchedState,
    cancelReason,
    errorMessage,
    readySubmitting,
    startedMatchId,
    now: clock.now,
    startQueue,
    cancelQueue,
    confirmReady,
    dismissModal,
    refreshActiveSession,
  };
}
