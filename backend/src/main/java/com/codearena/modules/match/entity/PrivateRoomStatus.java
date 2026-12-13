package com.codearena.modules.match.entity;

import java.util.EnumSet;
import java.util.Set;

/**
 * Values of {@code private_rooms.status} (CHECK constraint in V2).
 */
public enum PrivateRoomStatus {
    WAITING,
    READY,
    IN_PROGRESS,
    FINISHED,
    CLOSED;

    /** Statuses in which the host/guest is still occupied by the room. */
    public static final Set<PrivateRoomStatus> ACTIVE = EnumSet.of(WAITING, READY, IN_PROGRESS);
}
