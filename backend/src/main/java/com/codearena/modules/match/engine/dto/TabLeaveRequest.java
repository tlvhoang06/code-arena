package com.codearena.modules.match.engine.dto;

import jakarta.validation.constraints.NotNull;

/**
 * Body of {@code POST /api/matches/{id}/tab-leave} (api-contract 7.2.4).
 */
public record TabLeaveRequest(@NotNull TabAction action) {
}
