package com.codearena.modules.match.queue.dto;

import com.codearena.modules.match.entity.PrivateRoomStatus;

/**
 * {@code room} part of {@code GET /api/matches/active} (api-contract 7.1.4).
 *
 * @param role {@code HOST} | {@code GUEST}
 * @param mode {@code SOLO} | {@code TURN_BASED}, from {@code private_rooms.mode} (V6, Task #27)
 */
public record ActiveRoomView(
        String roomCode,
        String role,
        PrivateRoomStatus status,
        String mode,
        Long matchId
) {
}
