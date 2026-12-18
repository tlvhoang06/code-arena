/**
 * Types of the turn-based battle screen (api-contract 7.4, 9.2). Shapes that differ from
 * `core/types/api.ts` are declared here: once a match is over the backend sends
 * `currentTurnNumber`, `currentTurnUserId` and `turnDeadline` as `null`.
 */
import type {
  MatchDetail,
  MatchOutcome,
  MatchStatus,
  MatchTurnItem,
  MatchTurnStatus,
  SubmissionStatus,
  SubmissionVerdict,
} from '@/core/types/api';

/** Contract 7.4: 10 minutes per turn, at most 6 turns, 2 own skips in a row lose. */
export const TURN_LENGTH_MS = 10 * 60_000;
export const MAX_TURNS = 6;
export const SKIPS_TO_FORFEIT = 2;
/** Contract 7.2.3: a silent player loses 3 minutes after the last time the server saw them. */
export const DISCONNECT_FORFEIT_MS = 3 * 60_000;

/** `GET /api/matches/{id}/turns` as the backend really sends it. */
export interface TurnSnapshot {
  matchId: number;
  mode: MatchDetail['mode'];
  playerAId: number;
  playerBId: number;
  currentTurnNumber: number | null;
  currentTurnUserId: number | null;
  turnDeadline: string | null;
  consecutiveSkipsPlayerA: number;
  consecutiveSkipsPlayerB: number;
  turns: MatchTurnItem[];
}

/** `reason` of `MATCH_FINISHED` (backend `MatchFinishReason`). */
export type MatchFinishReason =
  | 'ACCEPTED_FIRST'
  | 'OPPONENT_DISCONNECTED'
  | 'OPPONENT_TAB_LEAVE'
  | 'BOTH_DISCONNECTED'
  | 'TIME_EXPIRED'
  | 'FORFEIT'
  | 'CONSECUTIVE_SKIPS'
  | 'BOTH_SKIPPED';

export interface EloChange {
  eloBefore: number;
  eloAfter: number;
  eloDelta: number;
}

export interface EloChanges {
  playerA: EloChange;
  playerB: EloChange;
}

/** Payloads of `/topic/match/{matchId}` used by this screen (contract 9.2). */
export interface TurnChangedPayload {
  matchId: number;
  turnNumber: number;
  currentTurnUserId: number;
  turnStartedAt: string;
  turnDeadline: string;
  previousTurnStatus: MatchTurnStatus | null;
  consecutiveSkipsPlayerA: number;
  consecutiveSkipsPlayerB: number;
}

export interface MatchFinishedPayload {
  matchId: number;
  status: MatchStatus;
  outcome: MatchOutcome;
  winnerId: number | null;
  reason: MatchFinishReason | null;
  eloChanges: EloChanges | null;
}

export interface MatchCancelledPayload {
  matchId: number;
  status: MatchStatus;
  outcome: MatchOutcome;
  reason: string;
}

export interface OpponentSubmittedPayload {
  matchId: number;
  opponentId: number;
  submissionCount: number;
}

export interface OpponentDisconnectedPayload {
  matchId: number;
  disconnectedUserId: number;
  disconnectedAt: string;
}

export interface TabLeaveWarningPayload {
  matchId: number;
  userId: number;
  warningDeadline: string;
}

interface Envelope<T extends string, D> {
  type: T;
  serverTime: string;
  data: D;
}

/** STOMP envelope `{ type, serverTime, data }` (contract 1.7) for the events handled here. */
export type MatchTopicEvent =
  | Envelope<'TURN_CHANGED', TurnChangedPayload>
  | Envelope<'MATCH_FINISHED', MatchFinishedPayload>
  | Envelope<'MATCH_CANCELLED', MatchCancelledPayload>
  | Envelope<'OPPONENT_SUBMITTED', OpponentSubmittedPayload>
  | Envelope<'OPPONENT_DISCONNECTED', OpponentDisconnectedPayload>
  | Envelope<'TAB_LEAVE_WARNING', TabLeaveWarningPayload>;

export interface TurnPlayer {
  id: number;
  displayName: string;
  eloRating: number;
}

/** Warning that the opponent may forfeit soon (disconnect or tab leave). */
export interface OpponentAlert {
  kind: 'DISCONNECTED' | 'TAB_LEAVE';
  /** Server instant at which the opponent forfeits if they do not come back. */
  deadline: string;
}

/** Everything the screen knows about the match, rebuilt from REST and patched by events. */
export interface TurnBasedState {
  matchId: number;
  meId: number;
  status: MatchStatus;
  isRanked: boolean;
  problemId: number | null;
  playerA: TurnPlayer;
  playerB: TurnPlayer;
  outcome: MatchOutcome | null;
  winnerId: number | null;
  finishReason: MatchFinishReason | null;
  eloChanges: EloChanges | null;
  eloApplied: boolean;
  turns: MatchTurnItem[];
  currentTurnNumber: number | null;
  currentTurnUserId: number | null;
  turnDeadline: string | null;
  skipsA: number;
  skipsB: number;
  /** How many submissions the opponent made in the match (from `OPPONENT_SUBMITTED`). */
  opponentSubmissions: number;
  opponentAlert: OpponentAlert | null;
  /** An event skipped ahead of what is known, so the REST state must be reloaded. */
  needsResync: boolean;
}

/** One of the player's own submissions in this match. */
export interface OwnSubmission {
  id: number;
  status: SubmissionStatus;
  verdict: SubmissionVerdict | null;
  submittedAt: string;
  passedTestCases: number | null;
  totalTestCases: number | null;
}
