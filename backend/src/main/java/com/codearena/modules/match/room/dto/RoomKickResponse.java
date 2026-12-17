package com.codearena.modules.match.room.dto;

/** Response of {@code POST /api/rooms/{code}/kick} (api-contract 7.3.5). */
public record RoomKickResponse(String roomCode, Long kickedUserId, String message) {

    public static RoomKickResponse kicked(String roomCode, long kickedUserId) {
        return new RoomKickResponse(roomCode, kickedUserId, "Guest has been kicked");
    }
}
