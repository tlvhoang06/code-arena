package com.codearena.modules.match.room.dto;

import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * Response of {@code PATCH /api/rooms/{code}/ranked-consent} (api-contract 7.3.7); the same object is the
 * payload of {@code RANKED_CONSENT_UPDATED} on {@code /topic/room/{roomCode}} (9.3).
 */
public record RankedConsentResponse(
        String roomCode,
        boolean hostRankedAgreed,
        boolean guestRankedAgreed,
        @JsonProperty("isRanked") boolean isRanked,
        boolean hostReady,
        boolean guestReady,
        PrivateRoomStatus roomStatus
) {

    public static RankedConsentResponse of(PrivateRoom room) {
        return new RankedConsentResponse(
                room.getRoomCode(),
                room.isHostRankedAgreed(),
                room.isGuestRankedAgreed(),
                room.isRanked(),
                room.isHostReady(),
                room.isGuestReady(),
                room.getStatus()
        );
    }
}
