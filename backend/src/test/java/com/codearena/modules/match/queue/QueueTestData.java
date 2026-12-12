package com.codearena.modules.match.queue;

import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.MatchmakingQueueEntry;
import com.codearena.modules.match.entity.QueueStatus;

import java.time.Instant;

/**
 * Builders shared by the matchmaking queue tests.
 */
final class QueueTestData {

    static final Instant NOW = Instant.parse("2026-11-30T05:22:00Z");

    private QueueTestData() {
    }

    static MatchmakingQueueEntry searching(long id, long userId, int elo, Instant joinedAt) {
        MatchmakingQueueEntry entry = new MatchmakingQueueEntry(userId);
        entry.setId(id);
        entry.startSearching(elo, EloPairingPolicy.INITIAL_TOLERANCE, joinedAt, joinedAt.plus(EloPairingPolicy.MAX_WAIT));
        return entry;
    }

    static MatchmakingQueueEntry withStatus(long id, long userId, int elo, Instant joinedAt, QueueStatus status) {
        MatchmakingQueueEntry entry = searching(id, userId, elo, joinedAt);
        entry.setStatus(status);
        return entry;
    }

    static Match readyMatch(long matchId, long playerA, int eloA, long playerB, int eloB, Instant createdAt) {
        Match match = Match.soloRankedReadyCheck(playerA, eloA, playerB, eloB, 5L, createdAt,
                createdAt.plus(MatchmakingEngine.READY_CHECK_WINDOW));
        match.setId(matchId);
        return match;
    }

    static Match inProgressMatch(long matchId, long playerA, int eloA, long playerB, int eloB, Instant startedAt) {
        Match match = readyMatch(matchId, playerA, eloA, playerB, eloB, startedAt.minusSeconds(20));
        match.setStatus(MatchStatus.IN_PROGRESS);
        match.setStartedAt(startedAt);
        return match;
    }
}
