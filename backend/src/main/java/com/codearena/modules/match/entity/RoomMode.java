package com.codearena.modules.match.entity;

/**
 * Game mode of a Private Room: {@code private_rooms.mode} (V6, CHECK {@code chk_private_rooms_mode}) and the
 * {@code mode} field of api-contract 7.3.1. It decides the {@code matches.mode} of the room's match:
 * {@link #SOLO} → {@link MatchMode#PRIVATE_ROOM} (classic 1vs1 race), {@link #TURN_BASED} →
 * {@link MatchMode#TURN_BASED} (players take turns, Task #27, api-contract 7.4).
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
