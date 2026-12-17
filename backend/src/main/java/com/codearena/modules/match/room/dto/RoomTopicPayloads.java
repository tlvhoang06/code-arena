package com.codearena.modules.match.room.dto;

import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.PrivateRoomStatus;

/**
 * Event types and {@code data} payloads of {@code /topic/room/{roomCode}} (api-contract 9.3).
 * {@code ROOM_READY_UPDATED} and {@code RANKED_CONSENT_UPDATED} reuse {@link RoomReadyResponse} and
 * {@link RankedConsentResponse}, whose JSON is the same.
 */
public final class RoomTopicPayloads {

    public static final String PLAYER_JOINED = "PLAYER_JOINED";
    public static final String PLAYER_LEFT = "PLAYER_LEFT";
    public static final String PLAYER_KICKED = "PLAYER_KICKED";
    public static final String ROOM_READY_UPDATED = "ROOM_READY_UPDATED";
    public static final String RANKED_CONSENT_UPDATED = "RANKED_CONSENT_UPDATED";
    public static final String ROOM_MATCH_STARTED = "ROOM_MATCH_STARTED";
    public static final String ROOM_EXPIRED = "ROOM_EXPIRED";

    public static final String ROLE_HOST = "HOST";
    public static final String ROLE_GUEST = "GUEST";
    public static final String INACTIVITY_TIMEOUT = "INACTIVITY_TIMEOUT";

    private RoomTopicPayloads() {
    }

    public record PlayerJoined(String roomCode, Long guestId, String guestDisplayName) {
    }

    /** {@code role} = {@code HOST} (the room is then CLOSED) | {@code GUEST}. */
    public record PlayerLeft(String roomCode, Long userId, String role, PrivateRoomStatus roomStatus) {
    }

    public record PlayerKicked(String roomCode, Long kickedUserId, String kickedDisplayName,
                               PrivateRoomStatus roomStatus) {
    }

    public record RoomMatchStarted(String roomCode, Long matchId, MatchMode mode, PrivateRoomStatus roomStatus) {
    }

    public record RoomExpired(String roomCode, PrivateRoomStatus roomStatus, String reason) {
    }
}
