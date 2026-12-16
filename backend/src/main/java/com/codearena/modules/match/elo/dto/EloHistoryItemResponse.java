package com.codearena.modules.match.elo.dto;

import com.codearena.modules.match.entity.EloHistory;

import java.time.Instant;

/**
 * One item of {@code GET /api/users/me/elo-history} (api-contract 7.2.6).
 */
public record EloHistoryItemResponse(
        Long id,
        Long matchId,
        Integer eloBefore,
        Integer eloAfter,
        Integer eloDelta,
        Instant createdAt
) {

    public static EloHistoryItemResponse from(EloHistory row) {
        return new EloHistoryItemResponse(
                row.getId(),
                row.getMatchId(),
                row.getEloBefore(),
                row.getEloAfter(),
                row.getEloDelta(),
                row.getCreatedAt()
        );
    }
}
