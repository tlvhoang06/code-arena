package com.codearena.modules.match.turnbased;

import com.codearena.modules.match.engine.ForfeitDeadline;
import com.codearena.modules.match.engine.MatchFinishReason;
import com.codearena.modules.match.engine.port.MatchSubmissionRecord;
import com.codearena.modules.match.engine.port.MatchSubmissionRecord.JudgeState;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchTurn;
import com.codearena.modules.match.entity.MatchTurnStatus;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

/**
 * Shared data of the turn-based tests, aligned with the example of api-contract 7.4.1: match 55, player A = 1,
 * player B = 2, turn 1 (B) starts at {@link #START} = 05:12:00Z, every turn lasts 10 minutes.
 */
final class TurnTestData {

    static final long MATCH_ID = 55L;
    static final long ROOM_ID = 7L;
    static final long PLAYER_A = 1L;
    static final long PLAYER_B = 2L;
    static final long OUTSIDER = 3L;
    static final long PROBLEM_ID = 5L;
    static final Instant START = Instant.parse("2026-11-30T05:12:00Z");

    private TurnTestData() {
    }

    static Clock clockAt(Instant instant) {
        return Clock.fixed(instant, ZoneOffset.UTC);
    }

    /** IN_PROGRESS TURN_BASED match 55 of a room, started at {@link #START}, unranked. */
    static Match turnBasedMatch() {
        Match match = Match.privateRoomStarted(MatchMode.TURN_BASED, ROOM_ID, PLAYER_A, 1350, PLAYER_B, 1280, false,
                TurnBasedRules.MATCH_DURATION_SECONDS, PROBLEM_ID, START);
        match.setId(MATCH_ID);
        return match;
    }

    /** ACTIVE turn {@code number} of {@code playerId} starting at {@code startedAt} (id = 100 + number). */
    static MatchTurn turn(int number, long playerId, Instant startedAt) {
        MatchTurn turn = MatchTurn.open(MATCH_ID, number, playerId, startedAt, TurnBasedRules.TURN_DURATION);
        turn.setId(100L + number);
        return turn;
    }

    static MatchTurn submittedTurn(int number, long playerId, Instant startedAt, Instant completedAt) {
        MatchTurn turn = turn(number, playerId, startedAt);
        turn.close(MatchTurnStatus.SUBMITTED, completedAt);
        return turn;
    }

    /** Turn that ran out: closed SKIPPED at its deadline. */
    static MatchTurn skippedTurn(int number, long playerId, Instant startedAt) {
        MatchTurn turn = turn(number, playerId, startedAt);
        turn.close(MatchTurnStatus.SKIPPED, turn.getDeadlineAt());
        return turn;
    }

    static MatchSubmissionRecord accepted(long id, long userId, Instant submittedAt, Instant judgedAt) {
        return new MatchSubmissionRecord(id, MATCH_ID, userId, submittedAt, JudgeState.COMPLETED, true, judgedAt);
    }

    static MatchSubmissionRecord rejected(long id, long userId, Instant submittedAt, Instant judgedAt) {
        return new MatchSubmissionRecord(id, MATCH_ID, userId, submittedAt, JudgeState.COMPLETED, false, judgedAt);
    }

    static MatchSubmissionRecord pending(long id, long userId, Instant submittedAt) {
        return new MatchSubmissionRecord(id, MATCH_ID, userId, submittedAt, JudgeState.RUNNING, false, null);
    }

    static MatchSubmissionRecord systemError(long id, long userId, Instant submittedAt, Instant judgedAt) {
        return new MatchSubmissionRecord(id, MATCH_ID, userId, submittedAt, JudgeState.SYSTEM_ERROR, false, judgedAt);
    }

    static ForfeitDeadline disconnectedAt(Instant at) {
        return new ForfeitDeadline(at, MatchFinishReason.OPPONENT_DISCONNECTED);
    }
}
