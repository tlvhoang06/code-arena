package com.codearena.modules.match.engine.dto;

import java.time.Instant;

/**
 * Response of {@code POST /api/matches/{id}/tab-leave} (api-contract 7.2.4).
 */
public record TabLeaveResponse(Long matchId, Long userId, TabAction action, Instant serverTime) {
}
