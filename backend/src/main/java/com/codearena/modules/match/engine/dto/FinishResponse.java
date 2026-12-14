package com.codearena.modules.match.engine.dto;

import com.codearena.modules.match.engine.port.EloSettlementPort.EloSettlement;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchStatus;

import java.time.Instant;

/**
 * Response of {@code POST /api/matches/{id}/finish} (api-contract 7.2.5). The four ELO fields are
 * {@code null} when no ELO was applied (unranked match, or ELO settlement not available).
 */
public record FinishResponse(
        Long matchId,
        MatchStatus status,
        MatchOutcome outcome,
        Long winnerId,
        boolean eloApplied,
        Integer playerAEloAfter,
        Integer playerBEloAfter,
        Integer playerAEloDelta,
        Integer playerBEloDelta,
        Instant endedAt
) {

    public static FinishResponse of(Match match, EloSettlement elo) {
        return new FinishResponse(
                match.getId(),
                match.getStatus(),
                match.getOutcome(),
                match.getWinnerId(),
                match.isEloApplied(),
                elo != null ? elo.playerA().eloAfter() : null,
                elo != null ? elo.playerB().eloAfter() : null,
                elo != null ? elo.playerA().eloDelta() : null,
                elo != null ? elo.playerB().eloDelta() : null,
                match.getEndedAt()
        );
    }
}
