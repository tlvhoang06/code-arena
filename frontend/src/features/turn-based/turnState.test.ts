import { describe, expect, it } from 'vitest';
import type { MatchDetail, MatchTurnItem } from '@/core/types/api';
import type { MatchTopicEvent, OwnSubmission, TurnSnapshot } from './turnBasedTypes';
import {
  applyMatchEvent,
  buildTurnState,
  deriveFinishReason,
  describeResult,
  formatTurnClock,
  getMyEloChange,
  getSubmitLock,
  getTurnSlots,
  getTurnUrgency,
  measureClockOffset,
  translateSubmitError,
} from './turnState';

// Contract 7.4.1 example: match 55, A = 1, B = 2, turn 3 of B active until 05:38:30.
const A = 1;
const B = 2;
const at = (time: string) => `2026-11-30T${time}Z`;
const ms = (time: string) => Date.parse(at(time));

function turn(
  turnNumber: number,
  playerId: number,
  status: MatchTurnItem['status'],
  startedAt: string,
  completedAt: string | null
): MatchTurnItem {
  return {
    id: 100 + turnNumber,
    turnNumber,
    playerId,
    status,
    startedAt: at(startedAt),
    deadlineAt: new Date(ms(startedAt) + 10 * 60_000).toISOString(),
    completedAt: completedAt ? at(completedAt) : null,
  };
}

const CONTRACT_TURNS = [
  turn(1, B, 'SUBMITTED', '05:12:00', '05:18:30'),
  turn(2, A, 'SKIPPED', '05:18:30', '05:28:30'),
  turn(3, B, 'ACTIVE', '05:28:30', null),
];

function matchDetail(overrides: Partial<MatchDetail> = {}): MatchDetail {
  const player = (id: number, name: string, elo: number) => ({
    id,
    displayName: name,
    eloRating: elo,
    eloBefore: elo,
    isReady: true,
  });
  return {
    id: 55,
    mode: 'TURN_BASED',
    isRanked: true,
    status: 'IN_PROGRESS',
    playerA: player(A, 'Coder A', 1350),
    playerB: player(B, 'Coder B', 1280),
    problemId: 5,
    privateRoomId: 7,
    winnerId: null,
    outcome: null,
    eloApplied: false,
    durationSeconds: 3600,
    readyDeadlineAt: null,
    startedAt: at('05:12:00'),
    endedAt: null,
    createdAt: at('05:12:00'),
    ...overrides,
  };
}

function snapshot(overrides: Partial<TurnSnapshot> = {}): TurnSnapshot {
  return {
    matchId: 55,
    mode: 'TURN_BASED',
    playerAId: A,
    playerBId: B,
    currentTurnNumber: 3,
    currentTurnUserId: B,
    turnDeadline: at('05:38:30'),
    consecutiveSkipsPlayerA: 1,
    consecutiveSkipsPlayerB: 0,
    turns: CONTRACT_TURNS,
    ...overrides,
  };
}

const stateFor = (meId: number) => buildTurnState(matchDetail(), snapshot(), meId, null);

function turnChanged(turnNumber: number, userId: number, startedAt: string): MatchTopicEvent {
  return {
    type: 'TURN_CHANGED',
    serverTime: at(startedAt),
    data: {
      matchId: 55,
      turnNumber,
      currentTurnUserId: userId,
      turnStartedAt: at(startedAt),
      turnDeadline: new Date(ms(startedAt) + 10 * 60_000).toISOString(),
      previousTurnStatus: 'SUBMITTED',
      consecutiveSkipsPlayerA: 1,
      consecutiveSkipsPlayerB: 0,
    },
  };
}

function own(id: number, submittedAt: string, status: OwnSubmission['status']): OwnSubmission {
  return {
    id,
    status,
    verdict: status === 'COMPLETED' ? 'WRONG_ANSWER' : status === 'SYSTEM_ERROR' ? 'SYSTEM_ERROR' : null,
    submittedAt: at(submittedAt),
    passedTestCases: null,
    totalTestCases: null,
  };
}

describe('building the state from REST', () => {
  it('reads the contract 7.4.1 example', () => {
    const state = stateFor(A);
    expect(state.currentTurnUserId).toBe(B);
    expect(state.turnDeadline).toBe(at('05:38:30'));
    expect(state.skipsA).toBe(1);
    expect(state.skipsB).toBe(0);
    expect(state.turns.map((t) => t.turnNumber)).toEqual([1, 2, 3]);
  });

  it('drops the current turn once the match is over', () => {
    const state = buildTurnState(
      matchDetail({ status: 'FINISHED', outcome: 'PLAYER_B_WIN', winnerId: B }),
      snapshot({ currentTurnNumber: null, currentTurnUserId: null, turnDeadline: null }),
      A,
      null
    );
    expect(state.currentTurnUserId).toBeNull();
    expect(state.turnDeadline).toBeNull();
  });

  it('keeps the finish reason and ELO announced by the event over a guess', () => {
    const finishedByEvent = applyMatchEvent(stateFor(A), {
      type: 'MATCH_FINISHED',
      serverTime: at('05:30:00'),
      data: {
        matchId: 55,
        status: 'FINISHED',
        outcome: 'PLAYER_A_WIN',
        winnerId: A,
        reason: 'OPPONENT_DISCONNECTED',
        eloChanges: {
          playerA: { eloBefore: 1350, eloAfter: 1363, eloDelta: 13 },
          playerB: { eloBefore: 1280, eloAfter: 1267, eloDelta: -13 },
        },
      },
    });
    const reloaded = buildTurnState(
      matchDetail({ status: 'FINISHED', outcome: 'PLAYER_A_WIN', winnerId: A, eloApplied: true }),
      snapshot({ currentTurnNumber: null, currentTurnUserId: null, turnDeadline: null }),
      A,
      finishedByEvent
    );
    expect(reloaded.finishReason).toBe('OPPONENT_DISCONNECTED');
    expect(getMyEloChange(reloaded)).toEqual({ eloBefore: 1350, eloAfter: 1363, eloDelta: 13 });
    expect(reloaded.needsResync).toBe(false);
  });
});

describe('applying match events', () => {
  it('closes the active turn and opens the next one on TURN_CHANGED', () => {
    const next = applyMatchEvent(stateFor(A), turnChanged(4, A, '05:31:00'));
    expect(next.turns.find((t) => t.turnNumber === 3)).toMatchObject({
      status: 'SUBMITTED',
      completedAt: at('05:31:00'),
    });
    expect(next.turns.at(-1)).toMatchObject({ turnNumber: 4, playerId: A, status: 'ACTIVE' });
    expect(next.currentTurnUserId).toBe(A);
    expect(next.needsResync).toBe(false);
  });

  it('closes a skipped turn at its own deadline', () => {
    const event = turnChanged(4, A, '05:38:31');
    if (event.type === 'TURN_CHANGED') {
      event.data.previousTurnStatus = 'SKIPPED';
    }
    const next = applyMatchEvent(stateFor(A), event);
    expect(next.turns.find((t) => t.turnNumber === 3)?.completedAt).toBe(
      new Date(ms('05:38:30')).toISOString()
    );
  });

  it('ignores a duplicate or late TURN_CHANGED', () => {
    const state = stateFor(A);
    expect(applyMatchEvent(state, turnChanged(3, B, '05:28:30'))).toBe(state);
    expect(applyMatchEvent(state, turnChanged(2, A, '05:18:30'))).toBe(state);
  });

  it('asks for a reload when an event skips a turn', () => {
    expect(applyMatchEvent(stateFor(A), turnChanged(5, B, '05:40:00')).needsResync).toBe(true);
  });

  it('ignores events of another match', () => {
    const state = stateFor(A);
    const event = turnChanged(4, A, '05:31:00');
    event.data.matchId = 99;
    expect(applyMatchEvent(state, event)).toBe(state);
  });

  it('ends the match on MATCH_FINISHED and closes the winning turn', () => {
    const finished = applyMatchEvent(stateFor(B), {
      type: 'MATCH_FINISHED',
      serverTime: at('05:33:00'),
      data: {
        matchId: 55,
        status: 'FINISHED',
        outcome: 'PLAYER_B_WIN',
        winnerId: B,
        reason: 'ACCEPTED_FIRST',
        eloChanges: null,
      },
    });
    expect(finished.status).toBe('FINISHED');
    expect(finished.turns.at(-1)).toMatchObject({ status: 'SUBMITTED', completedAt: at('05:33:00') });
    expect(finished.currentTurnUserId).toBeNull();
    expect(finished.needsResync).toBe(true);
    expect(describeResult(finished)).toMatchObject({ result: 'WIN', title: 'Bạn thắng' });
    expect(describeResult({ ...finished, meId: A })).toMatchObject({
      result: 'LOSS',
      detail: 'Coder B có bài nộp được chấm Accepted.',
    });
  });

  it('counts only the opponent submissions and clears their alert', () => {
    const state = stateFor(A);
    const mine: MatchTopicEvent = {
      type: 'OPPONENT_SUBMITTED',
      serverTime: at('05:30:00'),
      data: { matchId: 55, opponentId: A, submissionCount: 3 },
    };
    expect(applyMatchEvent(state, mine)).toBe(state);

    const disconnected = applyMatchEvent(state, {
      type: 'OPPONENT_DISCONNECTED',
      serverTime: at('05:30:30'),
      data: { matchId: 55, disconnectedUserId: B, disconnectedAt: at('05:30:00') },
    });
    expect(disconnected.opponentAlert).toEqual({
      kind: 'DISCONNECTED',
      deadline: new Date(ms('05:33:00')).toISOString(),
    });

    const back = applyMatchEvent(disconnected, {
      type: 'OPPONENT_SUBMITTED',
      serverTime: at('05:31:00'),
      data: { matchId: 55, opponentId: B, submissionCount: 2 },
    });
    expect(back.opponentSubmissions).toBe(2);
    expect(back.opponentAlert).toBeNull();
  });

  it('shows a tab-leave warning about the opponent only', () => {
    const state = stateFor(A);
    const warning = (userId: number): MatchTopicEvent => ({
      type: 'TAB_LEAVE_WARNING',
      serverTime: at('05:30:00'),
      data: { matchId: 55, userId, warningDeadline: at('05:30:30') },
    });
    expect(applyMatchEvent(state, warning(A))).toBe(state);
    expect(applyMatchEvent(state, warning(B)).opponentAlert).toEqual({
      kind: 'TAB_LEAVE',
      deadline: at('05:30:30'),
    });
  });

  it('marks the match cancelled on MATCH_CANCELLED', () => {
    const cancelled = applyMatchEvent(stateFor(A), {
      type: 'MATCH_CANCELLED',
      serverTime: at('05:30:00'),
      data: { matchId: 55, status: 'CANCELLED', outcome: 'CANCELLED', reason: 'READY_TIMEOUT' },
    });
    expect(cancelled.status).toBe('CANCELLED');
    expect(describeResult(cancelled)?.result).toBe('CANCELLED');
  });
});

describe('submit lock', () => {
  const myTurn = applyMatchEvent(stateFor(A), turnChanged(4, A, '05:31:00'));

  it('is closed outside the player turn and once the match is over', () => {
    expect(getSubmitLock(stateFor(A), [], ms('05:30:00'))).toBe('NOT_YOUR_TURN');
    expect(getSubmitLock({ ...myTurn, status: 'FINISHED' }, [], ms('05:32:00'))).toBe('MATCH_OVER');
    expect(getSubmitLock({ ...myTurn, status: 'READY' }, [], ms('05:32:00'))).toBe('NOT_STARTED');
  });

  it('opens during the turn and closes at the deadline', () => {
    expect(getSubmitLock(myTurn, [], ms('05:31:00'))).toBeNull();
    expect(getSubmitLock(myTurn, [], ms('05:40:59'))).toBeNull();
    expect(getSubmitLock(myTurn, [], ms('05:41:00'))).toBe('TURN_OVER');
  });

  it('allows one counted submission per turn, ignoring SYSTEM_ERROR', () => {
    const now = ms('05:33:00');
    expect(getSubmitLock(myTurn, [own(1, '05:32:00', 'QUEUED')], now)).toBe('JUDGING');
    expect(getSubmitLock(myTurn, [own(1, '05:32:00', 'COMPLETED')], now)).toBe('ALREADY_SUBMITTED');
    expect(getSubmitLock(myTurn, [own(1, '05:32:00', 'SYSTEM_ERROR')], now)).toBeNull();
    // A submission of an earlier turn does not count for this one.
    expect(getSubmitLock(myTurn, [own(1, '05:20:00', 'COMPLETED')], now)).toBeNull();
  });

  it('translates the server 409 messages', () => {
    expect(translateSubmitError('It is not your turn')).toMatch(/Chưa tới lượt/);
    expect(translateSubmitError('Your turn is over')).toMatch(/hết giờ/);
    expect(translateSubmitError('You already submitted in this turn')).toMatch(/đã nộp/);
    expect(translateSubmitError('Match is not in progress')).toBe('Match is not in progress');
  });
});

describe('finish reason from REST', () => {
  it('recognises the turn rules', () => {
    const skipped = [
      turn(1, A, 'SUBMITTED', '05:00:00', '05:01:00'),
      turn(2, B, 'SKIPPED', '05:01:00', '05:11:00'),
      turn(3, A, 'SKIPPED', '05:11:00', '05:21:00'),
    ];
    expect(deriveFinishReason('DRAW', skipped, A, B)).toBe('BOTH_SKIPPED');

    const twice = [
      turn(1, A, 'SKIPPED', '05:00:00', '05:10:00'),
      turn(2, B, 'SUBMITTED', '05:10:00', '05:11:00'),
      turn(3, A, 'SKIPPED', '05:11:00', '05:21:00'),
    ];
    expect(deriveFinishReason('FORFEIT_A', twice, A, B)).toBe('CONSECUTIVE_SKIPS');
    expect(deriveFinishReason('PLAYER_B_WIN', twice, A, B)).toBeNull();

    const six = Array.from({ length: 6 }, (_, i) =>
      turn(i + 1, i % 2 === 0 ? A : B, 'SUBMITTED', `05:0${i}:00`, `05:0${i}:30`)
    );
    expect(deriveFinishReason('DRAW', six, A, B)).toBe('TIME_EXPIRED');
    expect(deriveFinishReason('PLAYER_B_WIN', six, A, B)).toBe('ACCEPTED_FIRST');
  });

  it('cannot tell a disconnect from the turns', () => {
    expect(deriveFinishReason('FORFEIT_B', CONTRACT_TURNS, A, B)).toBeNull();
    expect(deriveFinishReason('DRAW', CONTRACT_TURNS.slice(0, 1), A, B)).toBeNull();
  });
});

describe('turn slots', () => {
  it('lists the 6 turns with the alternation still to come', () => {
    const slots = getTurnSlots(stateFor(A));
    expect(slots.map((s) => [s.playerId, s.status])).toEqual([
      [B, 'SUBMITTED'],
      [A, 'SKIPPED'],
      [B, 'ACTIVE'],
      [A, 'UPCOMING'],
      [B, 'UPCOMING'],
      [A, 'UPCOMING'],
    ]);
  });

  it('marks unplayed turns once the match is over', () => {
    const slots = getTurnSlots({ ...stateFor(A), status: 'FINISHED' });
    expect(slots.at(-1)?.status).toBe('NOT_PLAYED');
  });
});

describe('server clock', () => {
  it('measures the offset at the middle of the request', () => {
    expect(measureClockOffset(at('05:00:10'), ms('05:00:00'), ms('05:00:02'))).toBe(9_000);
    expect(measureClockOffset('not a date', 0, 0)).toBeNull();
  });

  it('formats and grades the remaining turn time', () => {
    expect(formatTurnClock(10 * 60_000)).toBe('10:00');
    expect(formatTurnClock(61_001)).toBe('01:02');
    expect(formatTurnClock(-1)).toBe('00:00');
    expect(getTurnUrgency(5 * 60_000)).toBe('normal');
    expect(getTurnUrgency(120_000)).toBe('soon');
    expect(getTurnUrgency(30_000)).toBe('critical');
  });
});
