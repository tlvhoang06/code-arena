import { httpClient } from '@/core/api/httpClient';
import { ACCESS_TOKEN_STORAGE_KEY } from '@/core/auth';
import { createStompTopicSubscription, type StompEnvelope } from '@/core/realtime';
import type {
  CreateSubmissionRequest,
  CreateSubmissionResponse,
  EloHistoryItem,
  MatchDetail,
  MatchHeartbeatResponse,
  MatchMode,
  MatchOutcome,
  MatchReadyResponse,
  MatchStatus,
  MatchTabLeaveResponse,
  PageResponse,
  ProblemDetail,
  SubmissionDetail,
  SubmissionSummary,
  TabLeaveAction,
} from '@/core/types/api';
import { isMatchMockFlagEnabled } from './matchmakingApi';

export const MATCH_HEARTBEAT_INTERVAL_MS = 10_000;
export const MATCH_FALLBACK_POLL_MS = 3_000;
export const TAB_LEAVE_FORFEIT_MS = 30_000;
export const DISCONNECT_FORFEIT_MS = 180_000;

export interface PlayerEloChange {
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
}

export interface EloSettlement {
  playerA: PlayerEloChange;
  playerB: PlayerEloChange;
}

export interface MatchFinishedStompData {
  matchId: number;
  status: MatchStatus;
  outcome: MatchOutcome;
  winnerId: number | null;
  reason?: string | null;
  eloChanges: EloSettlement | null;
}

export interface OpponentSubmittedStompData {
  matchId: number;
  opponentId: number;
  submissionCount: number;
}

export interface OpponentDisconnectedStompData {
  matchId: number;
  disconnectedUserId: number;
  disconnectedAt: string;
}

export interface TabLeaveWarningStompData {
  matchId: number;
  userId: number;
  warningDeadline: string;
}

export interface MatchTopicData {
  matchId: number;
  userId?: number;
  ready?: boolean;
  bothReady?: boolean;
  problemId?: number;
  mode?: MatchMode;
  serverStartTime?: string;
  serverEndTime?: string;
  durationSeconds?: number;
  status?: MatchStatus;
  outcome?: MatchOutcome;
  winnerId?: number | null;
  reason?: string | null;
  eloChanges?: EloSettlement | null;
  opponentId?: number;
  submissionCount?: number;
  disconnectedUserId?: number;
  disconnectedAt?: string;
  warningDeadline?: string;
}

export interface MatchRealtimeApi {
  readonly isMock: boolean;
  getMatchDetail: (matchId: number) => Promise<MatchDetail>;
  confirmReady: (matchId: number) => Promise<MatchReadyResponse>;
  sendHeartbeat: (matchId: number) => Promise<MatchHeartbeatResponse>;
  reportTabLeave: (matchId: number, action: TabLeaveAction) => Promise<MatchTabLeaveResponse>;
  getProblemDetail: (problemId: number) => Promise<ProblemDetail>;
  submitSolution: (request: CreateSubmissionRequest) => Promise<CreateSubmissionResponse>;
  getSubmissionDetail: (submissionId: number) => Promise<SubmissionDetail>;
  listOwnMatchSubmissions: (matchId: number) => Promise<SubmissionSummary[]>;
  getMyEloHistory: () => Promise<EloHistoryItem[]>;
  subscribeMatch: (
    matchId: number,
    handlers: {
      onMessage: (envelope: StompEnvelope<MatchTopicData>) => void;
      onPoll: () => void | Promise<void>;
      onConnectionChange?: (connected: boolean) => void;
    }
  ) => () => void;
}

function readAccessToken(): string | null {
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export const httpMatchRealtimeApi: MatchRealtimeApi = {
  isMock: false,
  getMatchDetail: async (matchId) =>
    (await httpClient.get<MatchDetail>(`/matches/${matchId}`)).data,
  confirmReady: async (matchId) =>
    (await httpClient.post<MatchReadyResponse>(`/matches/${matchId}/ready`)).data,
  sendHeartbeat: async (matchId) =>
    (await httpClient.post<MatchHeartbeatResponse>(`/matches/${matchId}/heartbeat`)).data,
  reportTabLeave: async (matchId, action) =>
    (
      await httpClient.post<MatchTabLeaveResponse>(`/matches/${matchId}/tab-leave`, {
        action,
      })
    ).data,
  getProblemDetail: async (problemId) =>
    (await httpClient.get<ProblemDetail>(`/problems/${problemId}`)).data,
  submitSolution: async (request) =>
    (await httpClient.post<CreateSubmissionResponse>('/submissions', request)).data,
  getSubmissionDetail: async (submissionId) =>
    (await httpClient.get<SubmissionDetail>(`/submissions/${submissionId}`)).data,
  listOwnMatchSubmissions: async (matchId) => {
    const response = await httpClient.get<PageResponse<SubmissionSummary>>('/submissions/me', {
      params: { page: 0, size: 50, sort: 'submittedAt,desc' },
    });
    return (response.data.content ?? []).filter((item) => item.matchId === matchId);
  },
  getMyEloHistory: async () => {
    const response = await httpClient.get<PageResponse<EloHistoryItem>>('/users/me/elo-history', {
      params: { page: 0, size: 20 },
    });
    return response.data.content ?? [];
  },
  subscribeMatch: (matchId, { onMessage, onPoll, onConnectionChange }) =>
    createStompTopicSubscription<MatchTopicData>({
      destination: `/topic/match/${matchId}`,
      getAccessToken: readAccessToken,
      fallbackPollMs: MATCH_FALLBACK_POLL_MS,
      onMessage,
      onPoll,
      onResync: () => {
        void onPoll();
      },
      onConnectionChange,
    }),
};

const MOCK_PROBLEM: ProblemDetail = {
  id: 1,
  slug: 'two-sum',
  title: 'Two Sum — Tổng hai số',
  description:
    'Cho mảng số nguyên gồm n phần tử a[0..n-1] và số nguyên mục tiêu target.\n\nHãy tìm hai chỉ số phân biệt i < j sao cho a[i] + a[j] = target. Dữ liệu đảm bảo luôn tồn tại đúng một cặp thỏa mãn.',
  inputFormat:
    'Dòng 1 chứa hai số nguyên n và target.\nDòng 2 chứa n số nguyên a[0], a[1], ..., a[n-1].',
  outputFormat: 'In ra hai chỉ số i và j (đánh số từ 0), cách nhau bởi một khoảng trắng.',
  constraintsText: '2 <= n <= 10^5\n-10^9 <= a[i], target <= 10^9',
  sampleInput: '4 9\n2 7 11 15',
  sampleOutput: '0 1',
  difficulty: 'EASY',
  eloDifficulty: 1200,
  tags: 'Arrays, Hash Map',
  timeLimitMs: 1000,
  memoryLimitMb: 256,
  status: 'PUBLISHED',
  authorId: 1,
  approvedBy: 1,
  approvedAt: '2026-12-01T00:00:00Z',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  sampleTestCases: [
    {
      id: 101,
      orderIndex: 1,
      inputData: '4 9\n2 7 11 15',
      expectedOutput: '0 1',
      isSample: true,
      points: 0,
    },
    {
      id: 102,
      orderIndex: 2,
      inputData: '3 6\n3 2 4',
      expectedOutput: '1 2',
      isSample: true,
      points: 0,
    },
  ],
};

/**
 * In-memory DEV/mock implementation activated ONLY when `VITE_MATCH_MOCK=true`
 * or when a developer switches to a mock role via `DevRoleSwitcher`.
 */
export function createMockMatchRealtimeApi(
  me: { id: number; displayName: string; eloRating: number },
  matchId: number
): MatchRealtimeApi {
  const OPPONENT = {
    id: 9101,
    displayName: 'Minh Khôi',
    eloRating: Math.max(800, me.eloRating + 20),
  };
  const startedAtMs = Date.now() - 15_000;
  let matchStatus: MatchStatus = 'IN_PROGRESS';
  let winnerId: number | null = null;
  let outcome: MatchOutcome | null = null;
  let endedAtIso: string | null = null;
  let eloApplied = false;
  let nextSubmissionId = 5001;

  const submissions = new Map<
    number,
    { detail: SubmissionDetail; createdAtMs: number; willFail: boolean }
  >();
  const eloHistory: EloHistoryItem[] = [];

  const listeners = new Set<(envelope: StompEnvelope<MatchTopicData>) => void>();

  const emit = (type: string, data: MatchTopicData) => {
    const envelope: StompEnvelope<MatchTopicData> = {
      type,
      serverTime: new Date().toISOString(),
      data,
    };
    listeners.forEach((fn) => fn(envelope));
  };

  const buildDetail = (): MatchDetail => ({
    id: matchId,
    mode: 'SOLO_RANKED',
    isRanked: true,
    status: matchStatus,
    playerA: {
      id: me.id,
      displayName: me.displayName,
      eloRating: eloApplied ? me.eloRating + 16 : me.eloRating,
      eloBefore: me.eloRating,
      isReady: true,
    },
    playerB: {
      id: OPPONENT.id,
      displayName: OPPONENT.displayName,
      eloRating: eloApplied ? OPPONENT.eloRating - 16 : OPPONENT.eloRating,
      eloBefore: OPPONENT.eloRating,
      isReady: true,
    },
    problemId: MOCK_PROBLEM.id,
    privateRoomId: null,
    winnerId,
    outcome,
    eloApplied,
    durationSeconds: 1800,
    readyDeadlineAt: null,
    startedAt: new Date(startedAtMs).toISOString(),
    endedAt: endedAtIso,
    createdAt: new Date(startedAtMs - 10_000).toISOString(),
  });

  return {
    isMock: true,
    getMatchDetail: async () => buildDetail(),
    confirmReady: async () => ({
      matchId,
      userId: me.id,
      ready: true,
      bothReady: true,
      readyDeadlineAt: new Date(Date.now() + 10_000).toISOString(),
    }),
    sendHeartbeat: async () => ({
      matchId,
      userId: me.id,
      serverTime: new Date().toISOString(),
    }),
    reportTabLeave: async (_id, action) => ({
      matchId,
      userId: me.id,
      action,
      serverTime: new Date().toISOString(),
    }),
    getProblemDetail: async () => MOCK_PROBLEM,
    submitSolution: async (request) => {
      const id = nextSubmissionId++;
      const now = Date.now();
      const submittedAt = new Date(now).toISOString();
      const willFail = /wrong_answer|\bwrong\b/i.test(request.sourceCode);
      const detail: SubmissionDetail = {
        id,
        userId: me.id,
        problemId: request.problemId,
        language: request.language,
        sourceCode: request.sourceCode,
        status: 'QUEUED',
        verdict: null,
        executionTimeMs: null,
        memoryUsedKb: null,
        passedTestCases: 0,
        totalTestCases: 10,
        compileOutput: null,
        errorMessage: null,
        matchId,
        contestId: null,
        submittedAt,
        judgedAt: null,
      };
      submissions.set(id, { detail, createdAtMs: now, willFail });

      // Simulate opponent submitting once so the activity strip stays realistic in dev mock.
      window.setTimeout(() => {
        if (matchStatus === 'IN_PROGRESS') {
          emit('OPPONENT_SUBMITTED', {
            matchId,
            opponentId: OPPONENT.id,
            submissionCount: 1,
          });
        }
      }, 250);

      return {
        id,
        userId: me.id,
        problemId: request.problemId,
        language: request.language,
        status: 'QUEUED',
        matchId,
        contestId: null,
        submittedAt,
      };
    },
    getSubmissionDetail: async (submissionId) => {
      const entry = submissions.get(submissionId);
      if (!entry) {
        throw new Error('Submission not found');
      }
      const elapsed = Date.now() - entry.createdAtMs;
      if (elapsed >= 900 && entry.detail.status !== 'COMPLETED') {
        entry.detail = {
          ...entry.detail,
          status: 'COMPLETED',
          verdict: entry.willFail ? 'WRONG_ANSWER' : 'ACCEPTED',
          executionTimeMs: entry.willFail ? 32 : 24,
          memoryUsedKb: 4120,
          passedTestCases: entry.willFail ? 3 : 10,
          totalTestCases: 10,
          errorMessage: entry.willFail
            ? 'Test case #4 failed: expected "1 2", got "0 1".'
            : null,
          judgedAt: new Date().toISOString(),
        };
        if (!entry.willFail && matchStatus === 'IN_PROGRESS') {
          matchStatus = 'FINISHED';
          winnerId = me.id;
          outcome = 'PLAYER_A_WIN';
          endedAtIso = new Date().toISOString();
          eloApplied = true;
          eloHistory.unshift({
            id: 8001,
            matchId,
            eloBefore: me.eloRating,
            eloAfter: me.eloRating + 16,
            eloDelta: 16,
            createdAt: endedAtIso,
          });
          emit('MATCH_FINISHED', {
            matchId,
            status: 'FINISHED',
            outcome: 'PLAYER_A_WIN',
            winnerId: me.id,
            reason: 'ACCEPTED_FIRST',
            eloChanges: {
              playerA: {
                eloBefore: me.eloRating,
                eloAfter: me.eloRating + 16,
                eloDelta: 16,
              },
              playerB: {
                eloBefore: OPPONENT.eloRating,
                eloAfter: OPPONENT.eloRating - 16,
                eloDelta: -16,
              },
            },
          });
        }
      } else if (elapsed >= 350 && entry.detail.status === 'QUEUED') {
        entry.detail = {
          ...entry.detail,
          status: 'RUNNING',
          passedTestCases: 4,
        };
      }
      return { ...entry.detail };
    },
    listOwnMatchSubmissions: async () =>
      Array.from(submissions.values())
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
        .map(({ detail }) => ({
          id: detail.id,
          problemId: detail.problemId,
          problemTitle: MOCK_PROBLEM.title,
          language: detail.language,
          status: detail.status,
          verdict: detail.verdict,
          executionTimeMs: detail.executionTimeMs,
          memoryUsedKb: detail.memoryUsedKb,
          matchId,
          contestId: null,
          submittedAt: detail.submittedAt,
        })),
    getMyEloHistory: async () => [...eloHistory],
    subscribeMatch: (id, { onMessage, onPoll, onConnectionChange }) => {
      listeners.add(onMessage);
      const unsub = createStompTopicSubscription({
        destination: `/topic/match/${id}`,
        fallbackPollMs: 1500,
        onMessage: () => undefined,
        onPoll,
        onConnectionChange,
        disableSocket: true,
      });
      return () => {
        listeners.delete(onMessage);
        unsub();
      };
    },
  };
}

export { isMatchMockFlagEnabled };
