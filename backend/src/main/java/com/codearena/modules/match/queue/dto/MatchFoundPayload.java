package com.codearena.modules.match.queue.dto;

import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchStatus;

import java.time.Instant;

/**
 * {@code data} of a {@code MATCH_FOUND} message on {@code /user/queue/matchmaking} (api-contract 9.5).
 */
public record MatchFoundPayload(
        Long matchId,
        MatchMode mode,
        MatchStatus status,
        OpponentView opponent,
        Instant readyDeadlineAt
) {
}
