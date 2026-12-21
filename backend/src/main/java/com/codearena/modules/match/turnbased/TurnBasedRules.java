package com.codearena.modules.match.turnbased;

import java.time.Duration;

/**
 * Rules of a TURN_BASED match (FR-11, GĐ-04, api-contract 7.4). All clocks are server UTC; the frontend only
 * displays them.
 */
public final class TurnBasedRules {

    /** Length of one turn: {@code deadline_at = started_at + 10 minutes}. */
    public static final Duration TURN_DURATION = Duration.ofMinutes(10);

    /** Turns of a whole match (3 per player). The last one ending without ACCEPTED is a draw. */
    public static final int MAX_TURNS = 6;

    /** A player who lets this many of their own turns in a row run out loses ({@code CONSECUTIVE_SKIPS}). */
    public static final int SKIPS_TO_FORFEIT = 2;

    /**
     * Upper bound of the match, stored as {@code matches.duration_seconds} / {@code private_rooms.duration_minutes}
     * (every turn used to the end). The room's own {@code durationMinutes} does not apply to TURN_BASED. The real
     * clock of the match is the deadline of the current turn, so {@code serverEndTime} is only nominal.
     */
    public static final int MATCH_DURATION_MINUTES = (int) TURN_DURATION.toMinutes() * MAX_TURNS;

    public static final int MATCH_DURATION_SECONDS = MATCH_DURATION_MINUTES * 60;

    private TurnBasedRules() {
    }
}
