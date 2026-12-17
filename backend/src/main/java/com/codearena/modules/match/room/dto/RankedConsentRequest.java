package com.codearena.modules.match.room.dto;

import jakarta.validation.constraints.NotNull;

/** Body of {@code PATCH /api/rooms/{code}/ranked-consent} (api-contract 7.3.7). */
public record RankedConsentRequest(@NotNull Boolean agreed) {
}
