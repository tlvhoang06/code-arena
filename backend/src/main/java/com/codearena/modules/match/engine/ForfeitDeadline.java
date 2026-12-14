package com.codearena.modules.match.engine;

import java.time.Instant;

/**
 * The instant at which a player loses by forfeit if nothing changes (no heartbeat / no tab RETURN), and
 * the reason that will be announced.
 */
public record ForfeitDeadline(Instant at, MatchFinishReason reason) {

    public boolean isPassed(Instant now) {
        return !now.isBefore(at);
    }
}
