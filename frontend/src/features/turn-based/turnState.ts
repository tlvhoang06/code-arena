/**
 * Pure rules of the turn-based screen: building the state from REST, applying STOMP events,
 * deciding whether Submit is open, and the server-synchronised clock. The server stays the
 * source of truth (contract 7.4); nothing here decides who wins.
 */
import type {
  MatchDetail,
  MatchOutcome,
  MatchTurnItem,
  MatchTurnStatus,
} from '@/core/types/api';
import {
  DISCONNECT_FORFEIT_MS,
  MAX_TURNS,
  type MatchFinishReason,
  type MatchTopicEvent,
  type OwnSubmission,
  type TurnBasedState,
  type TurnPlayer,
  type TurnSnapshot,
} from './turnBasedTypes';

function toPlayer(player: MatchDetail['playerA']): TurnPlayer {
  return { id: player.id, displayName: player.displayName, eloRating: player.eloRating };
}

function byTurnNumber(a: MatchTurnItem, b: MatchTurnItem): number {
  return a.turnNumber - b.turnNumber;
}

function lastTurnNumber(turns: MatchTurnItem[]): number {
  return turns.reduce((max, turn) => Math.max(max, turn.turnNumber), 0);
}

/**
 * Best guess of why a match ended, from the REST data only: `matches` stores the outcome
 * but not the reason, which only `MATCH_FINISHED` carries. Returns `null` when the turns
 * cannot tell (disconnect, tab leave, admin decision).
 */
export function deriveFinishReason(
  outcome: MatchOutcome | null,
  turns: MatchTurnItem[],
  playerAId: number,
  playerBId: number
): MatchFinishReason | null {
  const closed = turns.filter((turn) => turn.status !== 'ACTIVE').sort(byTurnNumber);
  const last = closed.at(-1);
  const beforeLast = closed.at(-2);

  switch (outcome) {
    case 'PLAYER_A_WIN':
    case 'PLAYER_B_WIN': {
      const winner = outcome === 'PLAYER_A_WIN' ? playerAId : playerBId;
      return last?.playerId === winner && last.status === 'SUBMITTED' ? 'ACCEPTED_FIRST' : null;
    }
    case 'FORFEIT_A':
    case 'FORFEIT_B': {
      const loser = outcome === 'FORFEIT_A' ? playerAId : playerBId;
      const own = closed.filter((turn) => turn.playerId === loser);
      const lastTwo = own.slice(-2);
      return last?.playerId === loser &&
        lastTwo.length === 2 &&
        lastTwo.every((turn) => turn.status === 'SKIPPED')
        ? 'CONSECUTIVE_SKIPS'
        : null;
    }
    case 'DRAW':
      if (last?.status === 'SKIPPED' && beforeLast?.status === 'SKIPPED') {
        return 'BOTH_SKIPPED';
      }
      return closed.length >= MAX_TURNS ? 'TIME_EXPIRED' : null;
    default:
      return null;
  }
}

/**
 * Builds the screen state from `GET /api/matches/{id}` and `GET /api/matches/{id}/turns`.
 * What REST cannot tell (finish reason, ELO changes, opponent activity) is kept from
 * `previous` when it describes the same match.
 */
export function buildTurnState(
  match: MatchDetail,
  snapshot: TurnSnapshot,
  meId: number,
  previous: TurnBasedState | null
): TurnBasedState {
  const carried = previous?.matchId === match.id ? previous : null;
  const turns = [...snapshot.turns].sort(byTurnNumber);
  const inProgress = match.status === 'IN_PROGRESS';
  const finishReason =
    match.status === 'FINISHED'
      ? (carried?.finishReason ??
        deriveFinishReason(match.outcome, turns, match.playerA.id, match.playerB.id))
      : null;

  return {
    matchId: match.id,
    meId,
    status: match.status,
    isRanked: match.isRanked,
    problemId: match.problemId,
    playerA: toPlayer(match.playerA),
    playerB: toPlayer(match.playerB),
    outcome: match.outcome,
    winnerId: match.winnerId,
    finishReason,
    eloChanges: carried?.eloChanges ?? null,
    eloApplied: match.eloApplied,
    turns,
    currentTurnNumber: inProgress ? snapshot.currentTurnNumber : null,
    currentTurnUserId: inProgress ? snapshot.currentTurnUserId : null,
    turnDeadline: inProgress ? snapshot.turnDeadline : null,
    skipsA: snapshot.consecutiveSkipsPlayerA,
    skipsB: snapshot.consecutiveSkipsPlayerB,
    opponentSubmissions: carried?.opponentSubmissions ?? 0,
    opponentAlert: inProgress ? (carried?.opponentAlert ?? null) : null,
    needsResync: false,
  };
}

function closeActiveTurn(
  turns: MatchTurnItem[],
  status: MatchTurnStatus,
  at: string
): MatchTurnItem[] {
  return turns.map((turn) =>
    turn.status === 'ACTIVE'
      ? {
          ...turn,
          status,
          // A skipped turn closes at its deadline even if the server switched a bit later.
          completedAt: status === 'SKIPPED' ? turn.deadlineAt : at,
        }
      : turn
  );
}

const SKIP_REASONS: ReadonlySet<MatchFinishReason> = new Set([
  'CONSECUTIVE_SKIPS',
  'BOTH_SKIPPED',
]);

/**
 * Applies one `/topic/match/{matchId}` event. Duplicate or late events are ignored; an
 * event that skips ahead sets `needsResync` so the caller reloads the REST state.
 */
export function applyMatchEvent(
  state: TurnBasedState,
  event: MatchTopicEvent
): TurnBasedState {
  if (event.data.matchId !== state.matchId) {
    return state;
  }

  switch (event.type) {
    case 'TURN_CHANGED': {
      const data = event.data;
      const known = lastTurnNumber(state.turns);
      if (state.status !== 'IN_PROGRESS' || data.turnNumber <= known) {
        return state;
      }
      const closed = data.previousTurnStatus
        ? closeActiveTurn(state.turns, data.previousTurnStatus, data.turnStartedAt)
        : state.turns;
      const opponentActed =
        data.previousTurnStatus === 'SUBMITTED' && data.currentTurnUserId === state.meId;
      return {
        ...state,
        turns: [
          ...closed,
          {
            // The event has no row id; the next REST reload brings the real one.
            id: -data.turnNumber,
            turnNumber: data.turnNumber,
            playerId: data.currentTurnUserId,
            status: 'ACTIVE',
            startedAt: data.turnStartedAt,
            deadlineAt: data.turnDeadline,
            completedAt: null,
          },
        ],
        currentTurnNumber: data.turnNumber,
        currentTurnUserId: data.currentTurnUserId,
        turnDeadline: data.turnDeadline,
        skipsA: data.consecutiveSkipsPlayerA,
        skipsB: data.consecutiveSkipsPlayerB,
        opponentAlert: opponentActed ? null : state.opponentAlert,
        needsResync: state.needsResync || data.turnNumber > known + 1,
      };
    }

    case 'MATCH_FINISHED': {
      const data = event.data;
      const closeAs: MatchTurnStatus | null =
        data.reason === 'ACCEPTED_FIRST'
          ? 'SUBMITTED'
          : data.reason && SKIP_REASONS.has(data.reason)
            ? 'SKIPPED'
            : null;
      return {
        ...state,
        status: 'FINISHED',
        outcome: data.outcome,
        winnerId: data.winnerId,
        finishReason: data.reason ?? state.finishReason,
        eloChanges: data.eloChanges ?? state.eloChanges,
        eloApplied: state.eloApplied || data.eloChanges !== null,
        turns: closeAs ? closeActiveTurn(state.turns, closeAs, event.serverTime) : state.turns,
        currentTurnNumber: null,
        currentTurnUserId: null,
        turnDeadline: null,
        opponentAlert: null,
        // The exact closing of the last turn comes from the server.
        needsResync: true,
      };
    }

    case 'MATCH_CANCELLED':
      return {
        ...state,
        status: 'CANCELLED',
        outcome: 'CANCELLED',
        winnerId: null,
        currentTurnNumber: null,
        currentTurnUserId: null,
        turnDeadline: null,
        opponentAlert: null,
        needsResync: true,
      };

    case 'OPPONENT_SUBMITTED':
      // Sent to both players; `opponentId` is whoever submitted.
      if (event.data.opponentId === state.meId) {
        return state;
      }
      return {
        ...state,
        opponentSubmissions: Math.max(state.opponentSubmissions, event.data.submissionCount),
        opponentAlert: null,
      };

    case 'OPPONENT_DISCONNECTED':
      if (event.data.disconnectedUserId === state.meId || state.status !== 'IN_PROGRESS') {
        return state;
      }
      return {
        ...state,
        opponentAlert: {
          kind: 'DISCONNECTED',
          deadline: new Date(
            Date.parse(event.data.disconnectedAt) + DISCONNECT_FORFEIT_MS
          ).toISOString(),
        },
      };

    case 'TAB_LEAVE_WARNING':
      if (event.data.userId === state.meId || state.status !== 'IN_PROGRESS') {
        return state;
      }
      return {
        ...state,
        opponentAlert: { kind: 'TAB_LEAVE', deadline: event.data.warningDeadline },
      };

    default:
      return state;
  }
}

export function getOpponent(state: TurnBasedState): TurnPlayer {
  return state.playerA.id === state.meId ? state.playerB : state.playerA;
}

export function getMe(state: TurnBasedState): TurnPlayer {
  return state.playerA.id === state.meId ? state.playerA : state.playerB;
}

export function skipsOf(state: TurnBasedState, playerId: number): number {
  return playerId === state.playerA.id ? state.skipsA : state.skipsB;
}

export function getActiveTurn(state: TurnBasedState): MatchTurnItem | null {
  return state.turns.find((turn) => turn.status === 'ACTIVE') ?? null;
}

export type SubmitLock =
  | 'NOT_STARTED'
  | 'MATCH_OVER'
  | 'NOT_YOUR_TURN'
  | 'TURN_OVER'
  | 'JUDGING'
  | 'ALREADY_SUBMITTED';

export const SUBMIT_LOCK_MESSAGES: Record<SubmitLock, string> = {
  NOT_STARTED: 'Trận chưa bắt đầu.',
  MATCH_OVER: 'Trận đã kết thúc, không thể nộp bài nữa.',
  NOT_YOUR_TURN: 'Chưa tới lượt của bạn. Bạn vẫn có thể soạn bài trước.',
  TURN_OVER: 'Lượt của bạn đã hết giờ, đang chờ server chuyển lượt.',
  JUDGING: 'Bài nộp của lượt này đang được chấm.',
  ALREADY_SUBMITTED: 'Bạn đã nộp bài trong lượt này.',
};

/** The player's submissions made during `turn` (submission and turn times are both server time). */
export function submissionsInTurn(
  turn: MatchTurnItem,
  submissions: OwnSubmission[]
): OwnSubmission[] {
  const start = Date.parse(turn.startedAt);
  const end = turn.completedAt ? Date.parse(turn.completedAt) : Number.POSITIVE_INFINITY;
  return submissions.filter((submission) => {
    const at = Date.parse(submission.submittedAt);
    return at >= start && at < end;
  });
}

/**
 * Why the Submit button is closed right now, or `null` when it is open. Mirrors the
 * server's checks (contract 7.4) so the player rarely meets a `409`; the server still
 * rejects a wrong-turn submission on its own.
 */
export function getSubmitLock(
  state: TurnBasedState,
  submissions: OwnSubmission[],
  serverNow: number
): SubmitLock | null {
  if (state.status === 'MATCHING' || state.status === 'READY') {
    return 'NOT_STARTED';
  }
  if (state.status !== 'IN_PROGRESS') {
    return 'MATCH_OVER';
  }
  if (state.currentTurnUserId !== state.meId) {
    return 'NOT_YOUR_TURN';
  }
  if (state.turnDeadline && serverNow >= Date.parse(state.turnDeadline)) {
    return 'TURN_OVER';
  }
  const turn = getActiveTurn(state);
  if (turn) {
    // A SYSTEM_ERROR does not count: the player may submit again in the same turn.
    const counted = submissionsInTurn(turn, submissions).filter(
      (submission) => submission.status !== 'SYSTEM_ERROR'
    );
    if (counted.some((s) => s.status === 'QUEUED' || s.status === 'RUNNING')) {
      return 'JUDGING';
    }
    if (counted.length > 0) {
      return 'ALREADY_SUBMITTED';
    }
  }
  return null;
}

const SERVER_SUBMIT_ERRORS: Record<string, string> = {
  'It is not your turn': SUBMIT_LOCK_MESSAGES.NOT_YOUR_TURN,
  'Your turn is over': SUBMIT_LOCK_MESSAGES.TURN_OVER,
  'You already submitted in this turn': SUBMIT_LOCK_MESSAGES.ALREADY_SUBMITTED,
};

/** Vietnamese text for the `409` messages of a wrong-turn submission (contract 7.4). */
export function translateSubmitError(message: string): string {
  return SERVER_SUBMIT_ERRORS[message] ?? message;
}

export type TurnSlotStatus = MatchTurnStatus | 'UPCOMING' | 'NOT_PLAYED';

export interface TurnSlot {
  turnNumber: number;
  playerId: number;
  status: TurnSlotStatus;
  startedAt: string | null;
  completedAt: string | null;
}

/** The 6 turns of the match: those played, the active one, and those still to come. */
export function getTurnSlots(state: TurnBasedState): TurnSlot[] {
  const first = state.turns[0]?.playerId ?? state.currentTurnUserId ?? state.playerA.id;
  const second = first === state.playerA.id ? state.playerB.id : state.playerA.id;
  const over = state.status !== 'IN_PROGRESS';

  return Array.from({ length: MAX_TURNS }, (_, index) => {
    const turnNumber = index + 1;
    const turn = state.turns.find((item) => item.turnNumber === turnNumber);
    if (turn) {
      return {
        turnNumber,
        playerId: turn.playerId,
        status: turn.status,
        startedAt: turn.startedAt,
        completedAt: turn.completedAt,
      };
    }
    return {
      turnNumber,
      playerId: turnNumber % 2 === 1 ? first : second,
      status: over ? 'NOT_PLAYED' : 'UPCOMING',
      startedAt: null,
      completedAt: null,
    };
  });
}

export type MatchResult = 'WIN' | 'LOSS' | 'DRAW' | 'CANCELLED';

export interface ResultSummary {
  result: MatchResult;
  title: string;
  detail: string;
}

/** Result of a finished or cancelled match, from the player's point of view. */
export function describeResult(state: TurnBasedState): ResultSummary | null {
  if (state.status === 'CANCELLED') {
    return { result: 'CANCELLED', title: 'Trận đã bị hủy', detail: 'Trận bị hủy, không ai thắng thua.' };
  }
  if (state.status !== 'FINISHED') {
    return null;
  }
  const opponent = getOpponent(state).displayName;
  const result: MatchResult =
    state.outcome === 'DRAW' || state.winnerId === null
      ? 'DRAW'
      : state.winnerId === state.meId
        ? 'WIN'
        : 'LOSS';
  const won = result === 'WIN';
  const title = result === 'DRAW' ? 'Hòa' : won ? 'Bạn thắng' : 'Bạn thua';

  const details: Record<MatchFinishReason, string> = {
    ACCEPTED_FIRST: won
      ? 'Bài nộp của bạn được chấm Accepted.'
      : `${opponent} có bài nộp được chấm Accepted.`,
    CONSECUTIVE_SKIPS: won
      ? `${opponent} đã bỏ 2 lượt liên tiếp.`
      : 'Bạn đã bỏ 2 lượt liên tiếp.',
    BOTH_SKIPPED: 'Cả hai người cùng bỏ lượt.',
    TIME_EXPIRED: `Đã hết ${MAX_TURNS} lượt mà chưa ai có bài Accepted.`,
    OPPONENT_DISCONNECTED: won
      ? `${opponent} mất kết nối quá 3 phút.`
      : 'Bạn mất kết nối quá 3 phút.',
    OPPONENT_TAB_LEAVE: won
      ? `${opponent} rời tab quá 30 giây.`
      : 'Bạn rời tab quá 30 giây.',
    BOTH_DISCONNECTED: 'Cả hai người cùng mất kết nối.',
    FORFEIT: 'Quản trị viên đã chốt kết quả trận.',
  };

  return {
    result,
    title,
    detail: state.finishReason ? details[state.finishReason] : 'Trận đã kết thúc.',
  };
}

/** ELO change of the player, when the server announced it. */
export function getMyEloChange(state: TurnBasedState) {
  if (!state.eloChanges) {
    return null;
  }
  return state.playerA.id === state.meId ? state.eloChanges.playerA : state.eloChanges.playerB;
}

/**
 * Offset to add to `Date.now()` to get server time, from a response carrying `serverTime`.
 * Taking the midpoint of the request removes most of the network delay.
 */
export function measureClockOffset(
  serverTime: string,
  sentAt: number,
  receivedAt: number
): number | null {
  const server = Date.parse(serverTime);
  if (Number.isNaN(server)) {
    return null;
  }
  return server - (sentAt + receivedAt) / 2;
}

/** Remaining turn time as `MM:SS`, rounded up so `00:00` only shows once time is up. */
export function formatTurnClock(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export type TurnUrgency = 'normal' | 'soon' | 'critical';

/** Under 2 minutes left is `soon`, under 30 seconds `critical`. */
export function getTurnUrgency(remainingMs: number): TurnUrgency {
  if (remainingMs <= 30_000) {
    return 'critical';
  }
  return remainingMs <= 120_000 ? 'soon' : 'normal';
}
