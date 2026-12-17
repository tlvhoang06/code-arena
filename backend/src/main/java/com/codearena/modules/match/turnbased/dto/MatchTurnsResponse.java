package com.codearena.modules.match.turnbased.dto;

import com.codearena.modules.match.entity.MatchMode;

import java.time.Instant;
import java.util.List;

/**
 * Response of {@code GET /api/matches/{id}/turns} (api-contract 7.4.1). {@code currentTurnNumber},
 * {@code currentTurnUserId} and {@code turnDeadline} describe the ACTIVE turn; they are {@code null} once the match
 * has ended. {@code consecutiveSkips*} are derived from {@code turns}, never stored.
 */
public record MatchTurnsResponse(
        Long matchId,
        MatchMode mode,
        Long playerAId,
        Long playerBId,
        Integer currentTurnNumber,
        Long currentTurnUserId,
        Instant turnDeadline,
        int consecutiveSkipsPlayerA,
        int consecutiveSkipsPlayerB,
        List<MatchTurnView> turns
) {
}
