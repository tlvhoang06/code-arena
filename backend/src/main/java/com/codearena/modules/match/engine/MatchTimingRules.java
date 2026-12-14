package com.codearena.modules.match.engine;

import java.time.Duration;

/**
 * Server-side timing rules of a 1vs1 match (GĐ-01, GĐ-02). All clocks are server UTC; the frontend only
 * displays them.
 */
public final class MatchTimingRules {

    /** No heartbeat for longer than this → the player forfeits (GĐ-01). */
    public static final Duration DISCONNECT_FORFEIT_AFTER = Duration.ofMinutes(3);

    /** Tab left for longer than this without RETURN → the player forfeits. */
    public static final Duration TAB_LEAVE_FORFEIT_AFTER = Duration.ofSeconds(30);

    /**
     * No heartbeat for this long → {@code OPPONENT_DISCONNECTED} is broadcast once (the forfeit only comes
     * at {@link #DISCONNECT_FORFEIT_AFTER}). Clients are expected to send a heartbeat every 10 seconds.
     */
    public static final Duration DISCONNECT_NOTICE_AFTER = Duration.ofSeconds(30);

    /**
     * GĐ-02: how long a decision may wait for an earlier submission that is still QUEUED/RUNNING. Equal to
     * the go-judge timeout (15s); past it, the hanging submission is ignored instead of freezing the match.
     */
    public static final Duration JUDGE_WAIT = Duration.ofSeconds(15);

    private MatchTimingRules() {
    }
}
