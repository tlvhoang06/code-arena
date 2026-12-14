package com.codearena.modules.match.engine.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * {@code playerA} / {@code playerB} of {@code GET /api/matches/{id}} (api-contract 7.2.1).
 * {@code eloRating} is the player's current rating, {@code eloBefore} the snapshot taken when the match was
 * created. {@code isReady} keeps its {@code is} prefix in JSON (api-contract 1.8).
 */
public record MatchPlayerView(
        Long id,
        String displayName,
        Integer eloRating,
        Integer eloBefore,
        @JsonProperty("isReady") boolean isReady
) {
}
