package com.codearena.modules.match.entity;

import java.util.EnumSet;
import java.util.Set;

/**
 * Values of {@code private_rooms.status} (CHECK constraint in V2, api-contract 10.12). The transitions are
 * enforced by {@link PrivateRoom}.
 */
public enum PrivateRoomStatus {
    WAITING,
    READY,
    IN_PROGRESS,
    FINISHED,
    CLOSED;

    /** Statuses in which the host/guest is still occupied by the room. */
    public static final Set<PrivateRoomStatus> ACTIVE = EnumSet.of(WAITING, READY, IN_PROGRESS);

    /** Lobby statuses: the room can still be joined/left/configured and expires after 15 idle minutes. */
    public static final Set<PrivateRoomStatus> OPEN = EnumSet.of(WAITING, READY);
}
