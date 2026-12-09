package com.codearena.modules.match.queue.dto;

import java.time.Instant;

/**
 * Response of {@code GET /api/matches/active}: both parts are explicit {@code null} when absent.
 */
public record ActiveSessionResponse(ActiveMatchView match, ActiveRoomView room, Instant serverTime) {
}
