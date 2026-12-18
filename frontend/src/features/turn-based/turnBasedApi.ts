/**
 * Data access of the turn-based screen. `TurnBasedApi` hides whether the data comes from
 * the backend or from the in-memory sample match (`VITE_TURN_BASED_MOCK`, on unless set
 * to `false`), so the screen and its tests do not care.
 */
import { ApiClientError, httpClient } from '@/core/api/httpClient';
import type {
  CreateSubmissionResponse,
  MatchDetail,
  MatchHeartbeatResponse,
  MatchTabLeaveResponse,
  PageResponse,
  ProblemDetail,
  SubmissionDetail,
  SubmissionLanguage,
  SubmissionSummary,
  TabLeaveAction,
} from '@/core/types/api';
import type { MatchTopicEvent, OwnSubmission, TurnSnapshot } from './turnBasedTypes';

export const isTurnBasedMock = import.meta.env.VITE_TURN_BASED_MOCK !== 'false';

/** How often the REST state is reloaded while there is no STOMP connection. */
export const RESYNC_INTERVAL_MS = 3_000;

export interface MatchEventHandlers {
  /** A `/topic/match/{matchId}` message. */
  onEvent: (event: MatchTopicEvent) => void;
  /** The state may be stale (timer, reconnect): reload it from REST. */
  onResync: () => void;
}

/**
 * Where match events come from. Today it is polling; a STOMP source only has to call
 * `onEvent` for each message and `onResync` after every (re)connect (contract 4.7: reload
 * `GET /api/matches/{id}` before listening again).
 */
export interface MatchEventSource {
  connect: (matchId: number, handlers: MatchEventHandlers) => () => void;
}

export interface TurnSubmissionRequest {
  matchId: number;
  problemId: number;
  language: SubmissionLanguage;
  sourceCode: string;
}

export interface TurnBasedApi {
  readonly isMock: boolean;
  readonly events: MatchEventSource;
  fetchMatch: (matchId: number) => Promise<MatchDetail>;
  fetchTurns: (matchId: number) => Promise<TurnSnapshot>;
  fetchProblem: (problemId: number) => Promise<ProblemDetail>;
  fetchOwnSubmissions: (matchId: number) => Promise<OwnSubmission[]>;
  submit: (request: TurnSubmissionRequest) => Promise<CreateSubmissionResponse>;
  fetchSubmission: (submissionId: number) => Promise<SubmissionDetail>;
  heartbeat: (matchId: number) => Promise<MatchHeartbeatResponse>;
  tabLeave: (matchId: number, action: TabLeaveAction) => Promise<MatchTabLeaveResponse>;
}

/**
 * Asks for a reload every `intervalMs`, when the browser comes back online and when the
 * tab becomes visible again.
 */
export function createPollingEventSource(intervalMs = RESYNC_INTERVAL_MS): MatchEventSource {
  return {
    connect: (_matchId, { onResync }) => {
      const timer = window.setInterval(onResync, intervalMs);
      const onVisible = () => {
        if (document.visibilityState === 'visible') {
          onResync();
        }
      };
      window.addEventListener('online', onResync);
      document.addEventListener('visibilitychange', onVisible);
      return () => {
        window.clearInterval(timer);
        window.removeEventListener('online', onResync);
        document.removeEventListener('visibilitychange', onVisible);
      };
    },
  };
}

/** Enough of the player's recent history to find every submission of one match. */
const OWN_HISTORY_PAGE_SIZE = 50;

export const httpTurnBasedApi: TurnBasedApi = {
  isMock: false,
  events: createPollingEventSource(),
  fetchMatch: async (matchId) =>
    (await httpClient.get<MatchDetail>(`/matches/${matchId}`)).data,
  fetchTurns: async (matchId) =>
    (await httpClient.get<TurnSnapshot>(`/matches/${matchId}/turns`)).data,
  fetchProblem: async (problemId) =>
    (await httpClient.get<ProblemDetail>(`/problems/${problemId}`)).data,
  fetchOwnSubmissions: async (matchId) => {
    const response = await httpClient.get<PageResponse<SubmissionSummary>>('/submissions/me', {
      params: { page: 0, size: OWN_HISTORY_PAGE_SIZE, sort: 'submittedAt,desc' },
    });
    return (response.data.content ?? [])
      .filter((item) => item.matchId === matchId)
      .map((item) => ({
        id: item.id,
        status: item.status,
        verdict: item.verdict,
        submittedAt: item.submittedAt,
        passedTestCases: null,
        totalTestCases: null,
      }));
  },
  submit: async (request) =>
    (await httpClient.post<CreateSubmissionResponse>('/submissions', request)).data,
  fetchSubmission: async (submissionId) =>
    (await httpClient.get<SubmissionDetail>(`/submissions/${submissionId}`)).data,
  heartbeat: async (matchId) =>
    (await httpClient.post<MatchHeartbeatResponse>(`/matches/${matchId}/heartbeat`)).data,
  tabLeave: async (matchId, action) =>
    (
      await httpClient.post<MatchTabLeaveResponse>(`/matches/${matchId}/tab-leave`, {
        action,
      })
    ).data,
};

export function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiClientError ? error.message : fallback;
}

export function getErrorStatus(error: unknown): number | null {
  return error instanceof ApiClientError ? error.status : null;
}
