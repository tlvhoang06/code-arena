package com.codearena.modules.match.queue.dto;

import com.codearena.modules.match.entity.QueueStatus;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;

/**
 * Response of {@code POST /api/matches/queue/join} (api-contract 7.1.1).
 *
 * @param matchId only present when the join paired the user immediately ({@code status = MATCHED});
 *                omitted from the JSON otherwise, so the SEARCHING shape is exactly the contract's.
 */
public record QueueJoinResponse(
        Long queueId,
        Long userId,
        Integer eloRating,
        Integer currentTolerance,
        QueueStatus status,
        Instant joinedAt,
        Instant expiresAt,
        @JsonInclude(JsonInclude.Include.NON_NULL) Long matchId
) {
}
