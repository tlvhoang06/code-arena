package com.codearena.modules.match.room;

import com.codearena.modules.match.entity.MatchMode;

/**
 * Game mode of a Private Room ({@code mode} of api-contract 7.3.1) and the {@code matches.mode} its match gets.
 *
 * <p>V2 has no {@code private_rooms.mode} column, so the mode is not stored yet: every room is {@link #SOLO}.
 * {@link #TURN_BASED} is accepted by the JSON contract but refused with 400 until Task #27 adds the turn-based
 * engine together with the Flyway migration for the column (api-contract 1.9).
 */
public enum RoomMode {
    SOLO(MatchMode.PRIVATE_ROOM),
    TURN_BASED(MatchMode.TURN_BASED);

    private final MatchMode matchMode;

    RoomMode(MatchMode matchMode) {
        this.matchMode = matchMode;
    }

    public MatchMode matchMode() {
        return matchMode;
    }
}
