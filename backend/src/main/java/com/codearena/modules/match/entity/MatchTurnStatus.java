package com.codearena.modules.match.entity;

/**
 * Values of {@code match_turns.status} (CHECK {@code chk_match_turns_status} in V2, api-contract 10.11).
 */
public enum MatchTurnStatus {
    /** The turn is being played: its player may submit until {@code deadline_at}. */
    ACTIVE,
    /** The player submitted in this turn (a verdict other than ACCEPTED, or no verdict in time). */
    SUBMITTED,
    /** The player let the turn run out without submitting anything. */
    SKIPPED;

    public boolean isClosed() {
        return this != ACTIVE;
    }
}
