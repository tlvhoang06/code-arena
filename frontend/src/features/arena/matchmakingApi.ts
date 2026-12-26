import { httpClient } from '@/core/api/httpClient';
import { ACCESS_TOKEN_STORAGE_KEY } from '@/core/auth';
import { createStompTopicSubscription, type StompEnvelope } from '@/core/realtime';
import type {
  ActiveSessionResponse,
  MatchDetail,
  MatchmakingJoinResponse,
  MatchmakingLeaveResponse,
  MatchmakingStatusResponse,
  MatchMode,
  MatchReadyResponse,
  MatchStatus,
} from '@/core/types/api';

export const QUEUE_FALLBACK_POLL_MS = 1500;
export const READY_FALLBACK_POLL_MS = 1000;
export const READY_CHECK_TOTAL_SECONDS = 15;
export const QUEUE_MAX_WAIT_SECONDS = 180;

export const isMatchMockFlagEnabled = import.meta.env.VITE_MATCH_MOCK === 'true';

export interface MatchFoundStompData {
  matchId: number;
  mode: MatchMode;
  status: MatchStatus;
  opponent: {
    id: number;
    displayName: string;
    eloRating: number;
  };
  readyDeadlineAt: string;
}

export interface QueueExpiredStompData {
  queueId: number;
  status: 'EXPIRED';
}

export interface PlayerReadyStompData {
  matchId: number;
  userId: number;
  ready: boolean;
  bothReady: boolean;
}

export interface MatchStartedStompData {
  matchId: number;
  problemId: number;
  mode: MatchMode;
  serverStartTime: string;
  serverEndTime: string;
  durationSeconds: number;
}

export interface MatchCancelledStompData {
  matchId: number;
  status: 'CANCELLED';
  outcome: 'CANCELLED';
  reason: string;
}

export interface MatchmakingApi {
  readonly isMock: boolean;
  joinQueue: () => Promise<MatchmakingJoinResponse>;
  leaveQueue: () => Promise<MatchmakingLeaveResponse>;
  getQueueStatus: () => Promise<MatchmakingStatusResponse>;
  getActiveSession: () => Promise<ActiveSessionResponse>;
  getMatchDetail: (matchId: number) => Promise<MatchDetail>;
  confirmReady: (matchId: number) => Promise<MatchReadyResponse>;
  subscribeQueue: (handlers: {
    onMessage: (envelope: StompEnvelope<MatchFoundStompData | QueueExpiredStompData>) => void;
    onPoll: () => void | Promise<void>;
    onConnectionChange?: (connected: boolean) => void;
  }) => () => void;
  subscribeMatch: (
    matchId: number,
    handlers: {
      onMessage: (
        envelope: StompEnvelope<
          PlayerReadyStompData | MatchStartedStompData | MatchCancelledStompData
        >
      ) => void;
      onPoll: () => void | Promise<void>;
      onConnectionChange?: (connected: boolean) => void;
    }
  ) => () => void;
}

/**
 * Computes the expanding ELO tolerance window per backend `EloPairingPolicy`:
 * `100 + 50 * floor(waitedSeconds / 15)`.
 */
export function computeEloTolerance(waitedSeconds: number): number {
  const safe = Math.max(0, Math.floor(waitedSeconds));
  return 100 + 50 * Math.floor(safe / 15);
}

function readAccessToken(): string | null {
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export const httpMatchmakingApi: MatchmakingApi = {
  isMock: false,
  joinQueue: async () =>
    (await httpClient.post<MatchmakingJoinResponse>('/matches/queue/join')).data,
  leaveQueue: async () =>
    (await httpClient.delete<MatchmakingLeaveResponse>('/matches/queue/leave')).data,
  getQueueStatus: async () =>
    (await httpClient.get<MatchmakingStatusResponse>('/matches/queue/status')).data,
  getActiveSession: async () =>
    (await httpClient.get<ActiveSessionResponse>('/matches/active')).data,
  getMatchDetail: async (matchId) =>
    (await httpClient.get<MatchDetail>(`/matches/${matchId}`)).data,
  confirmReady: async (matchId) =>
    (await httpClient.post<MatchReadyResponse>(`/matches/${matchId}/ready`)).data,
  subscribeQueue: ({ onMessage, onPoll, onConnectionChange }) =>
    createStompTopicSubscription<MatchFoundStompData | QueueExpiredStompData>({
      destination: '/user/queue/matchmaking',
      getAccessToken: readAccessToken,
      fallbackPollMs: QUEUE_FALLBACK_POLL_MS,
      onMessage,
      onPoll,
      onResync: () => {
        void onPoll();
      },
      onConnectionChange,
    }),
  subscribeMatch: (matchId, { onMessage, onPoll, onConnectionChange }) =>
    createStompTopicSubscription<
      PlayerReadyStompData | MatchStartedStompData | MatchCancelledStompData
    >({
      destination: `/topic/match/${matchId}`,
      getAccessToken: readAccessToken,
      fallbackPollMs: READY_FALLBACK_POLL_MS,
      onMessage,
      onPoll,
      onResync: () => {
        void onPoll();
      },
      onConnectionChange,
    }),
};

/**
 * In-memory DEV/mock matchmaking implementation used ONLY when `VITE_MATCH_MOCK=true`
 * or when a developer switches to a mock role via `DevRoleSwitcher`.
 */
export function createMockMatchmakingApi(me: {
  id: number;
  displayName: string;
  eloRating: number;
}): MatchmakingApi {
  const MOCK_MATCH_ID = 9001;
  const MOCK_QUEUE_ID = 7001;
  const OPPONENT = {
    id: 9101,
    displayName: 'Minh Khôi',
    eloRating: Math.max(800, me.eloRating + 20),
  };

  let joinedAtMs: number | null = null;
  let expiresAtMs: number | null = null;
  let matchStatus: MatchStatus | null = null;
  let readyDeadlineMs: number | null = null;
  let myReady = false;
  let opponentReady = false;
  let startedAtIso: string | null = null;
  let bothReadyTimer: number | null = null;

  const clearTimers = () => {
    if (bothReadyTimer !== null) {
      window.clearTimeout(bothReadyTimer);
      bothReadyTimer = null;
    }
  };

  const buildMatchDetail = (): MatchDetail => ({
    id: MOCK_MATCH_ID,
    mode: 'SOLO_RANKED',
    isRanked: true,
    status: matchStatus ?? 'READY',
    playerA: {
      id: me.id,
      displayName: me.displayName,
      eloRating: me.eloRating,
      eloBefore: me.eloRating,
      isReady: myReady,
    },
    playerB: {
      id: OPPONENT.id,
      displayName: OPPONENT.displayName,
      eloRating: OPPONENT.eloRating,
      eloBefore: OPPONENT.eloRating,
      isReady: opponentReady,
    },
    problemId: matchStatus === 'IN_PROGRESS' ? 1 : null,
    privateRoomId: null,
    winnerId: null,
    outcome: null,
    eloApplied: false,
    durationSeconds: 1800,
    readyDeadlineAt:
      matchStatus === 'READY' && readyDeadlineMs ? new Date(readyDeadlineMs).toISOString() : null,
    startedAt: startedAtIso,
    endedAt: null,
    createdAt: new Date(joinedAtMs ?? Date.now()).toISOString(),
  });

  return {
    isMock: true,
    joinQueue: async () => {
      clearTimers();
      const now = Date.now();
      joinedAtMs = now;
      expiresAtMs = now + QUEUE_MAX_WAIT_SECONDS * 1000;
      matchStatus = null;
      readyDeadlineMs = null;
      myReady = false;
      opponentReady = false;
      startedAtIso = null;

      return {
        queueId: MOCK_QUEUE_ID,
        userId: me.id,
        eloRating: me.eloRating,
        currentTolerance: 100,
        status: 'SEARCHING',
        joinedAt: new Date(now).toISOString(),
        expiresAt: new Date(expiresAtMs).toISOString(),
      };
    },
    leaveQueue: async () => {
      clearTimers();
      joinedAtMs = null;
      expiresAtMs = null;
      return {
        message: 'Đã rời hàng chờ (chế độ mẫu).',
        userId: me.id,
      };
    },
    getQueueStatus: async () => {
      if (joinedAtMs === null || expiresAtMs === null) {
        return { inQueue: false };
      }
      const now = Date.now();
      const waitedSeconds = Math.max(0, Math.floor((now - joinedAtMs) / 1000));
      if (waitedSeconds >= 2.5) {
        if (matchStatus === null) {
          matchStatus = 'READY';
          readyDeadlineMs = now + READY_CHECK_TOTAL_SECONDS * 1000;
        }
        return {
          inQueue: false,
          status: 'MATCHED',
          matchId: MOCK_MATCH_ID,
          matchStatus,
          readyDeadlineAt: new Date(readyDeadlineMs ?? now + 15000).toISOString(),
        };
      }
      return {
        inQueue: true,
        queueId: MOCK_QUEUE_ID,
        eloRating: me.eloRating,
        currentTolerance: computeEloTolerance(waitedSeconds),
        status: 'SEARCHING',
        joinedAt: new Date(joinedAtMs).toISOString(),
        expiresAt: new Date(expiresAtMs).toISOString(),
        waitedSeconds,
      };
    },
    getActiveSession: async () => {
      const now = Date.now();
      if (matchStatus === 'READY' && readyDeadlineMs !== null && now < readyDeadlineMs) {
        return {
          match: {
            id: MOCK_MATCH_ID,
            mode: 'SOLO_RANKED',
            isRanked: true,
            status: 'READY',
            opponent: OPPONENT,
            problemId: null,
            readyDeadlineAt: new Date(readyDeadlineMs).toISOString(),
            startedAt: null,
            serverEndTime: null,
          },
          room: null,
          serverTime: new Date(now).toISOString(),
        };
      }
      return {
        match: null,
        room: null,
        serverTime: new Date(now).toISOString(),
      };
    },
    getMatchDetail: async () => buildMatchDetail(),
    confirmReady: async () => {
      myReady = true;
      if (!opponentReady && bothReadyTimer === null) {
        bothReadyTimer = window.setTimeout(() => {
          opponentReady = true;
          matchStatus = 'IN_PROGRESS';
          startedAtIso = new Date().toISOString();
          bothReadyTimer = null;
        }, 600);
      }
      return {
        matchId: MOCK_MATCH_ID,
        userId: me.id,
        ready: true,
        bothReady: myReady && opponentReady,
        readyDeadlineAt: new Date(readyDeadlineMs ?? Date.now() + 15000).toISOString(),
      };
    },
    subscribeQueue: ({ onPoll, onConnectionChange }) =>
      createStompTopicSubscription({
        destination: '/user/queue/matchmaking',
        fallbackPollMs: 1000,
        onMessage: () => undefined,
        onPoll,
        onConnectionChange,
        disableSocket: true,
      }),
    subscribeMatch: (matchId, { onPoll, onConnectionChange }) =>
      createStompTopicSubscription({
        destination: `/topic/match/${matchId}`,
        fallbackPollMs: 500,
        onMessage: () => undefined,
        onPoll,
        onConnectionChange,
        disableSocket: true,
      }),
  };
}
