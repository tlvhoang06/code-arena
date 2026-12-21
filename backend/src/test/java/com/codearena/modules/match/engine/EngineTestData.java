package com.codearena.modules.match.engine;

import com.codearena.modules.match.engine.port.MatchSubmissionRecord;
import com.codearena.modules.match.engine.port.MatchSubmissionRecord.JudgeState;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchMode;
import org.springframework.transaction.support.TransactionOperations;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

/**
 * Builders shared by the match engine tests. Player A = 1 (ELO 1350), player B = 2 (ELO 1280), problem 5,
 * duration 1800s, as in the api-contract examples.
 */
final class EngineTestData {

    static final long MATCH_ID = 42L;
    static final long PLAYER_A = 1L;
    static final long PLAYER_B = 2L;
    static final long OUTSIDER = 3L;
    static final long PROBLEM_ID = 5L;
    static final Instant NOW = Instant.parse("2026-11-30T05:22:30Z");

    private EngineTestData() {
    }

    static Clock clockAt(Instant instant) {
        return Clock.fixed(instant, ZoneOffset.UTC);
    }

    /** Retry helper without a real transaction and without pauses, for unit tests of its callers. */
    static TransientFailureRetry directRetry() {
        return new TransientFailureRetry(TransactionOperations.withoutTransaction(), millis -> { });
    }

    /** READY match created at {@code createdAt}, Ready Check deadline 15s later, problem 5 pre-selected. */
    static Match readyMatch(Instant createdAt) {
        return readyMatch(createdAt, PROBLEM_ID);
    }

    static Match readyMatch(Instant createdAt, Long problemId) {
        Match match = Match.soloRankedReadyCheck(PLAYER_A, 1350, PLAYER_B, 1280, problemId, createdAt,
                createdAt.plusSeconds(15));
        match.setId(MATCH_ID);
        return match;
    }

    /** IN_PROGRESS match started at {@code startedAt} (ends 1800s later), both players ready. */
    static Match inProgressMatch(Instant startedAt) {
        Match match = readyMatch(startedAt.minusSeconds(10));
        match.markReady(PLAYER_A);
        match.markReady(PLAYER_B);
        match.start(PROBLEM_ID, startedAt);
        return match;
    }

    /** IN_PROGRESS TURN_BASED match of room 7 started at {@code startedAt} (Task #27), unranked. */
    static Match turnBasedMatch(Instant startedAt) {
        Match match = Match.privateRoomStarted(MatchMode.TURN_BASED, 7L, PLAYER_A, 1350, PLAYER_B, 1280, false, 3600,
                PROBLEM_ID, startedAt);
        match.setId(MATCH_ID);
        return match;
    }

    static MatchSubmissionRecord accepted(long id, long userId, Instant submittedAt, Instant judgedAt) {
        return new MatchSubmissionRecord(id, MATCH_ID, userId, submittedAt, JudgeState.COMPLETED, true, judgedAt);
    }

    static MatchSubmissionRecord rejected(long id, long userId, Instant submittedAt, Instant judgedAt) {
        return new MatchSubmissionRecord(id, MATCH_ID, userId, submittedAt, JudgeState.COMPLETED, false, judgedAt);
    }

    static MatchSubmissionRecord pending(long id, long userId, Instant submittedAt, JudgeState state) {
        return new MatchSubmissionRecord(id, MATCH_ID, userId, submittedAt, state, false, null);
    }

    static MatchSubmissionRecord systemError(long id, long userId, Instant submittedAt, Instant judgedAt) {
        return new MatchSubmissionRecord(id, MATCH_ID, userId, submittedAt, JudgeState.SYSTEM_ERROR, false, judgedAt);
    }
}
