package com.codearena.modules.match.room.dto;

import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.codearena.modules.match.entity.RoomMode;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.Instant;

/**
 * Full room object of {@code POST /api/rooms}, {@code GET /api/rooms/{code}} and {@code POST /api/rooms/join}
 * (api-contract 7.3.1). {@code mode} is the stored {@code private_rooms.mode} (V6, Task #27).
 */
public record RoomResponse(
        Long id,
        String roomCode,
        Long hostId,
        Long guestId,
        RoomMode mode,
        @JsonProperty("isRanked") boolean isRanked,
        boolean hostRankedAgreed,
        boolean guestRankedAgreed,
        boolean hostReady,
        boolean guestReady,
        Integer durationMinutes,
        PrivateRoomStatus status,
        Instant lastActivityAt,
        Instant createdAt
) {

    public static RoomResponse of(PrivateRoom room) {
        return new RoomResponse(
                room.getId(),
                room.getRoomCode(),
                room.getHostId(),
                room.getGuestId(),
                room.getMode(),
                room.isRanked(),
                room.isHostRankedAgreed(),
                room.isGuestRankedAgreed(),
                room.isHostReady(),
                room.isGuestReady(),
                room.getDurationMinutes(),
                room.getStatus(),
                room.getLastActivityAt(),
                room.getCreatedAt()
        );
    }
}
