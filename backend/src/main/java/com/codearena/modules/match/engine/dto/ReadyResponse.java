package com.codearena.modules.match.engine.dto;

import java.time.Instant;

/**
 * Response of {@code POST /api/matches/{id}/ready} (api-contract 7.2.2).
 */
public record ReadyResponse(Long matchId, Long userId, boolean ready, boolean bothReady, Instant readyDeadlineAt) {
}
