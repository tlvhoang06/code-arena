package com.codearena.modules.match.room.dto;

import jakarta.validation.constraints.NotNull;

/** Body of {@code POST /api/rooms/{code}/ready} (api-contract 7.3.6). */
public record RoomReadyRequest(@NotNull Boolean ready) {
}
