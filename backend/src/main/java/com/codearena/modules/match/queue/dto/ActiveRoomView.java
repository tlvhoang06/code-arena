package com.codearena.modules.match.queue.dto;

import com.codearena.modules.match.entity.PrivateRoomStatus;

/**
 * {@code room} part of {@code GET /api/matches/active} (api-contract 7.1.4).
 *
 * @param role {@code HOST} | {@code GUEST}
 * @param mode {@code SOLO} | {@code TURN_BASED}; V2 has no {@code private_rooms.mode} column yet
 *             (Task #21 adds it with default {@code SOLO} in a V6+ migration, see api-contract 1.9)
 */
public record ActiveRoomView(
        String roomCode,
        String role,
        PrivateRoomStatus status,
        String mode,
        Long matchId
) {
}
