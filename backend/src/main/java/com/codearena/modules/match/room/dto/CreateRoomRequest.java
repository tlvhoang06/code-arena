package com.codearena.modules.match.room.dto;

import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.RoomMode;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/**
 * Body of {@code POST /api/rooms} (api-contract 7.3.1). Every field is optional; the body itself may be omitted.
 *
 * @param durationMinutes 5–120, default 30; ignored by a {@code TURN_BASED} room, whose length is set by the turn
 *                        rules (6 turns × 10 minutes)
 * @param isRanked        {@code true} records the host's consent to a ranked match; the room only becomes
 *                        ranked when the guest agrees too
 * @param mode            {@code SOLO} (default) | {@code TURN_BASED}; any other value is a 400
 */
public record CreateRoomRequest(
        @Min(PrivateRoom.MIN_DURATION_MINUTES) @Max(PrivateRoom.MAX_DURATION_MINUTES) Integer durationMinutes,
        @JsonProperty("isRanked") Boolean isRanked,
        RoomMode mode
) {

    public static CreateRoomRequest defaults() {
        return new CreateRoomRequest(null, null, null);
    }

    public int durationOrDefault() {
        return durationMinutes != null ? durationMinutes : PrivateRoom.DEFAULT_DURATION_MINUTES;
    }

    public boolean rankedRequested() {
        return Boolean.TRUE.equals(isRanked);
    }

    public RoomMode modeOrDefault() {
        return mode != null ? mode : RoomMode.SOLO;
    }
}
