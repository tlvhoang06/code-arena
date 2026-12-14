package com.codearena.modules.match.engine.dto;

import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchStatus;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.Instant;

/**
 * Response of {@code GET /api/matches/{id}} (api-contract 7.2.1). {@code problemId} is {@code null} until
 * the match is IN_PROGRESS: the problem is only revealed once both players are ready.
 */
public record MatchDetailResponse(
        Long id,
        MatchMode mode,
        @JsonProperty("isRanked") boolean isRanked,
        MatchStatus status,
        MatchPlayerView playerA,
        MatchPlayerView playerB,
        Long problemId,
        Long privateRoomId,
        Long winnerId,
        MatchOutcome outcome,
        boolean eloApplied,
        Integer durationSeconds,
        Instant readyDeadlineAt,
        Instant startedAt,
        Instant endedAt,
        Instant createdAt
) {
}
