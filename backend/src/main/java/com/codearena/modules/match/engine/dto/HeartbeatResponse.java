package com.codearena.modules.match.engine.dto;

import java.time.Instant;

/**
 * Response of {@code POST /api/matches/{id}/heartbeat} (api-contract 7.2.3).
 */
public record HeartbeatResponse(Long matchId, Long userId, Instant serverTime) {
}
