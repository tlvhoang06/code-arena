package com.codearena.modules.match.entity;

import java.util.EnumSet;
import java.util.Set;

/**
 * Values of {@code matches.status} (CHECK constraint in V2).
 */
public enum MatchStatus {
    MATCHING,
    READY,
    IN_PROGRESS,
    FINISHED,
    CANCELLED;

    /** Statuses in which a player is considered "busy" (cannot queue, used by F5/reconnect). */
    public static final Set<MatchStatus> ACTIVE = EnumSet.of(READY, IN_PROGRESS);
}
