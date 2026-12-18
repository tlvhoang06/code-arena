/**
 * In-memory sample turn-based match, used while the backend cannot take match submissions
 * yet. It follows the rules of contract 7.4 (10-minute turns, 6 turns, one counted
 * submission per turn, 2 own skips lose, both skipping is a draw) so the screen can be
 * shown end to end:
 * - the player always opens turn 1 (the real server draws it at random);
 * - the opponent submits {@link MOCK_OPPONENT_THINK_MS} into each of their turns and gets
 *   Wrong Answer;
 * - the player's first submission gets Wrong Answer, the next one Accepted.
 * Time is read from `Date.now()`, so tests drive it with fake timers.
 */
import { ApiClientError } from '@/core/api/httpClient';
import type {
  CreateSubmissionResponse,
  MatchDetail,
  MatchOutcome,
  MatchStatus,
  MatchTurnItem,
  MatchTurnStatus,
  ProblemDetail,
  SubmissionDetail,
  SubmissionLanguage,
  SubmissionStatus,
  SubmissionVerdict,
} from '@/core/types/api';
import { createPollingEventSource, type TurnBasedApi } from './turnBasedApi';
import {
  MAX_TURNS,
  SKIPS_TO_FORFEIT,
  TURN_LENGTH_MS,
  type MatchFinishReason,
  type MatchTopicEvent,
  type TurnPlayer,
  type TurnSnapshot,
} from './turnBasedTypes';

export const MOCK_JUDGE_MS = 3_000;
export const MOCK_OPPONENT_THINK_MS = 15_000;
export const MOCK_PROBLEM_ID = 1;
/** How often the sample match pushes its events to the screen. */
export const MOCK_EVENT_INTERVAL_MS = 1_000;

const MOCK_OPPONENT_BASE: TurnPlayer = { id: 9100, displayName: 'Coder B', eloRating: 1240 };
const TOTAL_TEST_CASES = 10;

interface MockTurn {
  id: number;
  turnNumber: number;
  playerId: number;
  status: MatchTurnStatus;
  startedAt: number;
  deadlineAt: number;
  completedAt: number | null;
}

interface MockSubmission {
  id: number;
  userId: number;
  language: SubmissionLanguage;
  sourceCode: string;
  verdict: SubmissionVerdict;
  submittedAt: number;
  judgedAt: number;
}

interface MockMatch {
  id: number;
  me: TurnPlayer;
  opponent: TurnPlayer;
  createdAt: number;
  status: MatchStatus;
  outcome: MatchOutcome | null;
  winnerId: number | null;
  endedAt: number | null;
  turns: MockTurn[];
  submissions: MockSubmission[];
  events: MatchTopicEvent[];
}

let matches = new Map<string, MockMatch>();
let nextTurnId = 1;
let nextSubmissionId = 1;

/** Forgets every sample match (tests). */
export function resetMockTurnBased(): void {
  matches = new Map();
  nextTurnId = 1;
  nextSubmissionId = 1;
}

const iso = (at: number) => new Date(at).toISOString();

function conflict(message: string, path: string): ApiClientError {
  return new ApiClientError({
    status: 409,
    error: 'Conflict',
    message,
    path,
    timestamp: iso(Date.now()),
    isNetworkError: false,
  });
}

function activeTurn(match: MockMatch): MockTurn | undefined {
  return match.turns.find((turn) => turn.status === 'ACTIVE');
}

function consecutiveSkips(match: MockMatch, playerId: number): number {
  let count = 0;
  for (const turn of [...match.turns].reverse()) {
    if (turn.playerId !== playerId || turn.status === 'ACTIVE') {
      continue;
    }
    if (turn.status !== 'SKIPPED') {
      break;
    }
    count += 1;
  }
  return count;
}

function skipCounters(match: MockMatch) {
  return {
    consecutiveSkipsPlayerA: consecutiveSkips(match, match.me.id),
    consecutiveSkipsPlayerB: consecutiveSkips(match, match.opponent.id),
  };
}

function emit(match: MockMatch, at: number, event: Omit<MatchTopicEvent, 'serverTime'>): void {
  match.events.push({ ...event, serverTime: iso(at) } as MatchTopicEvent);
}

function openTurn(match: MockMatch, playerId: number, at: number, previous: MatchTurnStatus | null) {
  const turn: MockTurn = {
    id: nextTurnId++,
    turnNumber: match.turns.length + 1,
    playerId,
    status: 'ACTIVE',
    startedAt: at,
    deadlineAt: at + TURN_LENGTH_MS,
    completedAt: null,
  };
  match.turns.push(turn);
  emit(match, at, {
    type: 'TURN_CHANGED',
    data: {
      matchId: match.id,
      turnNumber: turn.turnNumber,
      currentTurnUserId: playerId,
      turnStartedAt: iso(at),
      turnDeadline: iso(turn.deadlineAt),
      previousTurnStatus: previous,
      ...skipCounters(match),
    },
  });
}

function finish(
  match: MockMatch,
  outcome: MatchOutcome,
  reason: MatchFinishReason,
  at: number
): void {
  match.status = 'FINISHED';
  match.outcome = outcome;
  match.winnerId =
    outcome === 'PLAYER_A_WIN' || outcome === 'FORFEIT_B'
      ? match.me.id
      : outcome === 'PLAYER_B_WIN' || outcome === 'FORFEIT_A'
        ? match.opponent.id
        : null;
  match.endedAt = at;
  emit(match, at, {
    type: 'MATCH_FINISHED',
    data: {
      matchId: match.id,
      status: 'FINISHED',
      outcome,
      winnerId: match.winnerId,
      reason,
      // The sample match is unranked.
      eloChanges: null,
    },
  });
}

/** Closes `turn` and either ends the match or opens the next turn (contract 7.4). */
function closeTurn(match: MockMatch, turn: MockTurn, status: MatchTurnStatus, at: number): void {
  turn.status = status;
  turn.completedAt = at;
  const isMe = turn.playerId === match.me.id;

  if (consecutiveSkips(match, turn.playerId) >= SKIPS_TO_FORFEIT) {
    finish(match, isMe ? 'FORFEIT_A' : 'FORFEIT_B', 'CONSECUTIVE_SKIPS', at);
    return;
  }
  if (consecutiveSkips(match, match.me.id) >= 1 && consecutiveSkips(match, match.opponent.id) >= 1) {
    finish(match, 'DRAW', 'BOTH_SKIPPED', at);
    return;
  }
  if (turn.turnNumber >= MAX_TURNS) {
    finish(match, 'DRAW', 'TIME_EXPIRED', at);
    return;
  }
  openTurn(match, isMe ? match.opponent.id : match.me.id, at, status);
}

function submissionsOfTurn(match: MockMatch, turn: MockTurn): MockSubmission[] {
  return match.submissions.filter(
    (submission) =>
      submission.userId === turn.playerId &&
      submission.submittedAt >= turn.startedAt &&
      submission.submittedAt < (turn.completedAt ?? Number.POSITIVE_INFINITY)
  );
}

/** Plays the match forward up to `now`. */
function advance(match: MockMatch, now: number): void {
  for (;;) {
    const turn = activeTurn(match);
    if (match.status !== 'IN_PROGRESS' || !turn) {
      return;
    }
    const submitted = submissionsOfTurn(match, turn);

    const opponentMoveAt = turn.startedAt + MOCK_OPPONENT_THINK_MS;
    if (
      turn.playerId === match.opponent.id &&
      submitted.length === 0 &&
      now >= opponentMoveAt &&
      opponentMoveAt < turn.deadlineAt
    ) {
      match.submissions.push({
        id: nextSubmissionId++,
        userId: match.opponent.id,
        language: 'CPP17',
        sourceCode: '',
        verdict: 'WRONG_ANSWER',
        submittedAt: opponentMoveAt,
        judgedAt: opponentMoveAt + MOCK_JUDGE_MS,
      });
      emit(match, opponentMoveAt, {
        type: 'OPPONENT_SUBMITTED',
        data: {
          matchId: match.id,
          opponentId: match.opponent.id,
          submissionCount: match.submissions.filter((s) => s.userId === match.opponent.id).length,
        },
      });
      continue;
    }

    const judged = submitted.find((submission) => submission.judgedAt <= now);
    if (judged) {
      if (judged.verdict === 'ACCEPTED') {
        turn.status = 'SUBMITTED';
        turn.completedAt = judged.judgedAt;
        const meWon = turn.playerId === match.me.id;
        finish(match, meWon ? 'PLAYER_A_WIN' : 'PLAYER_B_WIN', 'ACCEPTED_FIRST', judged.judgedAt);
        return;
      }
      closeTurn(match, turn, 'SUBMITTED', judged.judgedAt);
      continue;
    }
    if (submitted.length > 0) {
      // Still being judged: the turn waits for the verdict.
      return;
    }
    if (now >= turn.deadlineAt) {
      closeTurn(match, turn, 'SKIPPED', turn.deadlineAt);
      continue;
    }
    return;
  }
}

function matchOf(me: TurnPlayer, matchId: number): MockMatch {
  const key = `${me.id}:${matchId}`;
  let match = matches.get(key);
  if (!match) {
    const now = Date.now();
    const opponent =
      me.id === MOCK_OPPONENT_BASE.id
        ? { ...MOCK_OPPONENT_BASE, id: MOCK_OPPONENT_BASE.id + 1 }
        : MOCK_OPPONENT_BASE;
    match = {
      id: matchId,
      me,
      opponent,
      createdAt: now,
      status: 'IN_PROGRESS',
      outcome: null,
      winnerId: null,
      endedAt: null,
      turns: [],
      submissions: [],
      events: [],
    };
    openTurn(match, me.id, now, null);
    matches.set(key, match);
  }
  advance(match, Date.now());
  return match;
}

function toTurnItem(turn: MockTurn): MatchTurnItem {
  return {
    id: turn.id,
    turnNumber: turn.turnNumber,
    playerId: turn.playerId,
    status: turn.status,
    startedAt: iso(turn.startedAt),
    deadlineAt: iso(turn.deadlineAt),
    completedAt: turn.completedAt === null ? null : iso(turn.completedAt),
  };
}

function submissionStatus(submission: MockSubmission, now: number): SubmissionStatus {
  if (now >= submission.judgedAt) {
    return 'COMPLETED';
  }
  return now >= submission.submittedAt + MOCK_JUDGE_MS / 3 ? 'RUNNING' : 'QUEUED';
}

function findOwnSubmission(
  me: TurnPlayer,
  submissionId: number
): { match: MockMatch; submission: MockSubmission } | undefined {
  for (const match of matches.values()) {
    if (match.me.id !== me.id) {
      continue;
    }
    const submission = match.submissions.find(
      (item) => item.id === submissionId && item.userId === me.id
    );
    if (submission) {
      return { match, submission };
    }
  }
  return undefined;
}

const MOCK_PROBLEM: Omit<ProblemDetail, 'createdAt' | 'updatedAt'> = {
  id: MOCK_PROBLEM_ID,
  slug: 'tong-hai-so',
  title: 'Tổng hai số',
  description:
    'Cho hai số nguyên a và b. Hãy in ra tổng a + b.\n\nĐây là đề mẫu của trận thử: lần nộp đầu tiên của bạn được chấm Wrong Answer, lần sau được chấm Accepted.',
  inputFormat: 'Một dòng gồm hai số nguyên a, b.',
  outputFormat: 'Một số nguyên là tổng a + b.',
  constraintsText: '-10^9 ≤ a, b ≤ 10^9',
  sampleInput: '3 5',
  sampleOutput: '8',
  difficulty: 'EASY',
  eloDifficulty: 900,
  tags: 'math',
  timeLimitMs: 1000,
  memoryLimitMb: 256,
  status: 'PUBLISHED',
  authorId: 1,
  approvedBy: 1,
  approvedAt: null,
};

/** The sample-match implementation of {@link TurnBasedApi} for the signed-in player. */
export function createMockTurnBasedApi(me: TurnPlayer): TurnBasedApi {
  const fallbackSource = createPollingEventSource(10_000);

  return {
    isMock: true,
    events: {
      connect: (matchId, handlers) => {
        const timer = window.setInterval(() => {
          const match = matchOf(me, matchId);
          const pending = match.events.splice(0);
          pending.forEach(handlers.onEvent);
        }, MOCK_EVENT_INTERVAL_MS);
        const disconnect = fallbackSource.connect(matchId, handlers);
        return () => {
          window.clearInterval(timer);
          disconnect();
        };
      },
    },

    fetchMatch: async (matchId): Promise<MatchDetail> => {
      const match = matchOf(me, matchId);
      const player = (p: TurnPlayer) => ({
        id: p.id,
        displayName: p.displayName,
        eloRating: p.eloRating,
        eloBefore: p.eloRating,
        isReady: true,
      });
      return {
        id: match.id,
        mode: 'TURN_BASED',
        isRanked: false,
        status: match.status,
        playerA: player(match.me),
        playerB: player(match.opponent),
        problemId: MOCK_PROBLEM_ID,
        privateRoomId: 1,
        winnerId: match.winnerId,
        outcome: match.outcome,
        eloApplied: false,
        durationSeconds: (MAX_TURNS * TURN_LENGTH_MS) / 1000,
        readyDeadlineAt: null,
        startedAt: iso(match.createdAt),
        endedAt: match.endedAt === null ? null : iso(match.endedAt),
        createdAt: iso(match.createdAt),
      };
    },

    fetchTurns: async (matchId): Promise<TurnSnapshot> => {
      const match = matchOf(me, matchId);
      const turn = activeTurn(match);
      return {
        matchId: match.id,
        mode: 'TURN_BASED',
        playerAId: match.me.id,
        playerBId: match.opponent.id,
        currentTurnNumber: turn?.turnNumber ?? null,
        currentTurnUserId: turn?.playerId ?? null,
        turnDeadline: turn ? iso(turn.deadlineAt) : null,
        ...skipCounters(match),
        turns: match.turns.map(toTurnItem),
      };
    },

    fetchProblem: async () => {
      const at = iso(Date.now());
      return { ...MOCK_PROBLEM, createdAt: at, updatedAt: at };
    },

    fetchOwnSubmissions: async (matchId) => {
      const match = matchOf(me, matchId);
      const now = Date.now();
      return match.submissions
        .filter((submission) => submission.userId === me.id)
        .map((submission) => {
          const status = submissionStatus(submission, now);
          return {
            id: submission.id,
            status,
            verdict: status === 'COMPLETED' ? submission.verdict : null,
            submittedAt: iso(submission.submittedAt),
            passedTestCases: null,
            totalTestCases: null,
          };
        });
    },

    submit: async (request): Promise<CreateSubmissionResponse> => {
      const path = '/api/submissions';
      const match = matchOf(me, request.matchId);
      const now = Date.now();
      const turn = activeTurn(match);
      if (match.status !== 'IN_PROGRESS' || !turn) {
        throw conflict('Match is not in progress', path);
      }
      if (turn.playerId !== me.id) {
        throw conflict('It is not your turn', path);
      }
      if (now >= turn.deadlineAt) {
        throw conflict('Your turn is over', path);
      }
      if (submissionsOfTurn(match, turn).length > 0) {
        throw conflict('You already submitted in this turn', path);
      }
      const previous = match.submissions.filter((s) => s.userId === me.id).length;
      const submission: MockSubmission = {
        id: nextSubmissionId++,
        userId: me.id,
        language: request.language,
        sourceCode: request.sourceCode,
        verdict: previous === 0 ? 'WRONG_ANSWER' : 'ACCEPTED',
        submittedAt: now,
        judgedAt: now + MOCK_JUDGE_MS,
      };
      match.submissions.push(submission);
      return {
        id: submission.id,
        userId: me.id,
        problemId: request.problemId,
        language: request.language,
        status: 'QUEUED',
        matchId: match.id,
        contestId: null,
        submittedAt: iso(now),
      };
    },

    fetchSubmission: async (submissionId): Promise<SubmissionDetail> => {
      const found = findOwnSubmission(me, submissionId);
      if (!found) {
        throw new ApiClientError({
          status: 404,
          error: 'Not Found',
          message: 'Submission not found',
          path: `/api/submissions/${submissionId}`,
          timestamp: iso(Date.now()),
          isNetworkError: false,
        });
      }
      const { match, submission } = found;
      advance(match, Date.now());
      const status = submissionStatus(submission, Date.now());
      const done = status === 'COMPLETED';
      const accepted = submission.verdict === 'ACCEPTED';
      return {
        id: submission.id,
        userId: me.id,
        problemId: MOCK_PROBLEM_ID,
        language: submission.language,
        sourceCode: submission.sourceCode,
        status,
        verdict: done ? submission.verdict : null,
        executionTimeMs: done ? 12 : null,
        memoryUsedKb: done ? 3200 : null,
        passedTestCases: done ? (accepted ? TOTAL_TEST_CASES : 3) : null,
        totalTestCases: done ? TOTAL_TEST_CASES : null,
        compileOutput: null,
        errorMessage: null,
        matchId: match.id,
        contestId: null,
        submittedAt: iso(submission.submittedAt),
        judgedAt: done ? iso(submission.judgedAt) : null,
      };
    },

    heartbeat: async (matchId) => ({ matchId, userId: me.id, serverTime: iso(Date.now()) }),
    tabLeave: async (matchId, action) => ({
      matchId,
      userId: me.id,
      action,
      serverTime: iso(Date.now()),
    }),
  };
}
