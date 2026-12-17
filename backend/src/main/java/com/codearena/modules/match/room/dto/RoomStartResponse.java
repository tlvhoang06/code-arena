package com.codearena.modules.match.room.dto;

import com.codearena.modules.match.entity.PrivateRoomStatus;

/** Response of {@code POST /api/rooms/{code}/start} (api-contract 7.3.8). */
public record RoomStartResponse(String roomCode, Long matchId, PrivateRoomStatus roomStatus, String message) {

    public static RoomStartResponse started(String roomCode, long matchId, PrivateRoomStatus roomStatus) {
        return new RoomStartResponse(roomCode, matchId, roomStatus, "Match started");
    }
}
