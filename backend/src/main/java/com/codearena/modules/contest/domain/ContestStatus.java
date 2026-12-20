package com.codearena.modules.contest.domain;

import java.time.Instant;

/** Lifecycle of a contest (api-contract §10.7): {@code UPCOMING → ACTIVE → CLOSED}, never backwards. */
public enum ContestStatus {
    UPCOMING,
    ACTIVE,
    CLOSED;

    /**
     * The status the clock says a contest is in. The {@code status} column follows it within a second
     * (see {@code ContestStatusScheduler}); every rule that must be exact reads the times through this method.
     */
    public static ContestStatus at(Instant now, Instant startTime, Instant endTime) {
        if (now.isBefore(startTime)) {
            return UPCOMING;
        }
        return now.isBefore(endTime) ? ACTIVE : CLOSED;
    }
}
