package com.codearena.modules.contest.api.dto;

import java.time.Instant;

/** {@code POST /api/contests/{id}/register} (api-contract §8.5). */
public record ContestRegistrationResponse(
        Long contestId,
        Long userId,
        Instant registeredAt,
        String message
) {
}
