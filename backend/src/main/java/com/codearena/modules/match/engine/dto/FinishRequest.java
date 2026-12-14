package com.codearena.modules.match.engine.dto;

import com.codearena.modules.match.engine.MatchFinishReason;
import com.codearena.modules.match.entity.MatchOutcome;
import jakarta.validation.constraints.NotNull;

/**
 * Body of the ADMIN-only {@code POST /api/matches/{id}/finish} (api-contract 7.2.5). In normal play the
 * server derives outcome and reason itself and never takes them from a client.
 */
public record FinishRequest(@NotNull MatchOutcome outcome, @NotNull MatchFinishReason reason) {
}
