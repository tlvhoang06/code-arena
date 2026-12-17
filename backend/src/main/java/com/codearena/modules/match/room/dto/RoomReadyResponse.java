package com.codearena.modules.match.room.dto;

import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.PrivateRoomStatus;

/**
 * Response of {@code POST /api/rooms/{code}/ready} (api-contract 7.3.6); the same object is the payload of
 * {@code ROOM_READY_UPDATED} on {@code /topic/room/{roomCode}} (9.3).
 */
public record RoomReadyResponse(String roomCode, boolean hostReady, boolean guestReady, PrivateRoomStatus roomStatus) {

    public static RoomReadyResponse of(PrivateRoom room) {
        return new RoomReadyResponse(room.getRoomCode(), room.isHostReady(), room.isGuestReady(), room.getStatus());
    }
}
