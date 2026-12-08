package com.codearena.modules.match.queue.dto;

import java.time.Instant;

/**
 * Standard STOMP message envelope (api-contract 1.7 / 9).
 */
public record StompEnvelope<T>(String type, Instant serverTime, T data) {
}
