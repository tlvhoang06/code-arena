package com.codearena.common.api;

import java.time.Instant;

/**
 * Standard JSON error payload shared across all CodeArena REST endpoints.
 */
public record ApiErrorResponse(
        Instant timestamp,
        int status,
        String error,
        String message,
        String path
) {
}

