package com.codearena.modules.match.room.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/**
 * Body of {@code POST /api/rooms/join} (api-contract 7.3.3). Six letters/digits, case-insensitive and trimmed
 * ({@code " a3b7k9 "} joins {@code A3B7K9}); anything else is a 400 and does not count as a guess.
 */
public record JoinRoomRequest(
        @NotNull
        @Pattern(regexp = "^\\s*[A-Za-z0-9]{6}\\s*$", message = "must be a 6-character room code")
        String roomCode
) {
}
