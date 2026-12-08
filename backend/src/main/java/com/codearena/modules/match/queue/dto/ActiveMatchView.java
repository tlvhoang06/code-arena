package com.codearena.modules.match.queue.dto;

import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchStatus;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.Instant;

/**
 * {@code match} part of {@code GET /api/matches/active} (api-contract 7.1.4).
 * {@code isRanked} keeps its {@code is} prefix in JSON (api-contract 1.8).
 */
public record ActiveMatchView(
        Long id,
        MatchMode mode,
        @JsonProperty("isRanked") boolean isRanked,
        MatchStatus status,
        OpponentView opponent,
        Long problemId,
        Instant readyDeadlineAt,
        Instant startedAt,
        Instant serverEndTime
) {
}
