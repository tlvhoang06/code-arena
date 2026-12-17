package com.codearena.modules.match.turnbased.dto;

import com.codearena.modules.match.entity.MatchTurn;
import com.codearena.modules.match.entity.MatchTurnStatus;

import java.time.Instant;

/** One element of {@code turns} in {@code GET /api/matches/{id}/turns} (api-contract 7.4.1). */
public record MatchTurnView(
        Long id,
        Integer turnNumber,
        Long playerId,
        MatchTurnStatus status,
        Instant startedAt,
        Instant deadlineAt,
        Instant completedAt
) {

    public static MatchTurnView of(MatchTurn turn) {
        return new MatchTurnView(turn.getId(), turn.getTurnNumber(), turn.getPlayerId(), turn.getStatus(),
                turn.getStartedAt(), turn.getDeadlineAt(), turn.getCompletedAt());
    }
}
