package com.codearena.modules.match.entity;

import java.util.EnumSet;
import java.util.Set;

/**
 * Values of {@code matches.status} (CHECK constraint in V2) and the lifecycle state machine of a match
 * (api-contract 10.9):
 *
 * <pre>
 * MATCHING ──► READY ──► IN_PROGRESS ──► FINISHED
 *                │             │
 *                └─────────────┴──────► CANCELLED
 * </pre>
 *
 * {@code FINISHED} and {@code CANCELLED} are terminal. Any other move is rejected with 409.
 */
public enum MatchStatus {
    MATCHING,
    READY,
    IN_PROGRESS,
    FINISHED,
    CANCELLED;

    /** Statuses in which a player is considered "busy" (cannot queue, used by F5/reconnect). */
    public static final Set<MatchStatus> ACTIVE = EnumSet.of(READY, IN_PROGRESS);

    /** Statuses after which nothing can change any more (the match is "completed"). */
    public static final Set<MatchStatus> TERMINAL = EnumSet.of(FINISHED, CANCELLED);

    public boolean canTransitionTo(MatchStatus target) {
        return switch (this) {
            case MATCHING -> target == READY;
            case READY -> target == IN_PROGRESS || target == CANCELLED;
            case IN_PROGRESS -> target == FINISHED || target == CANCELLED;
            case FINISHED, CANCELLED -> false;
        };
    }

    public boolean isTerminal() {
        return TERMINAL.contains(this);
    }
}
