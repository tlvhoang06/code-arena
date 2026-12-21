package com.codearena.modules.match.room.dto;

import com.codearena.modules.match.entity.PrivateRoomStatus;

/** Response of {@code POST /api/rooms/{code}/leave} (api-contract 7.3.4); {@code action} is always {@code LEFT}. */
public record RoomLeaveResponse(String roomCode, Long userId, String action, PrivateRoomStatus roomStatus) {

    public static RoomLeaveResponse left(String roomCode, long userId, PrivateRoomStatus roomStatus) {
        return new RoomLeaveResponse(roomCode, userId, "LEFT", roomStatus);
    }
}
