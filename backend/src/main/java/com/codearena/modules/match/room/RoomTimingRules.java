package com.codearena.modules.match.room;

import java.time.Duration;

/**
 * Time rules of the Private Room lobby (api-contract 7.3).
 */
public final class RoomTimingRules {

    /** An open room (WAITING/READY) with no lobby action for this long is CLOSED ({@code ROOM_EXPIRED}). */
    public static final Duration IDLE_TIMEOUT = Duration.ofMinutes(15);

    private RoomTimingRules() {
    }
}
