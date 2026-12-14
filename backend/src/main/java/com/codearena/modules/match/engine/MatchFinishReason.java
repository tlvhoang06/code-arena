package com.codearena.modules.match.engine;

/**
 * Why a match ended, broadcast as {@code reason} in {@code MATCH_FINISHED} (api-contract 7.2.5 / 9.2).
 * {@code matches} has no column for it: the outcome is persisted, the reason is only announced.
 */
public enum MatchFinishReason {
    /** The winner's ACCEPTED submission was submitted first ({@code submitted_at}, GĐ-02). */
    ACCEPTED_FIRST,
    /** No heartbeat from the loser for more than 3 minutes (GĐ-01). */
    OPPONENT_DISCONNECTED,
    /** The loser left the tab for more than 30 seconds without returning. */
    OPPONENT_TAB_LEAVE,
    /** Both players went past their disconnect/tab deadline at the very same instant → draw. */
    BOTH_DISCONNECTED,
    /** Time is over and nobody got ACCEPTED → draw. */
    TIME_EXPIRED,
    /** Explicit forfeit (admin decision). */
    FORFEIT,
    /** Turn-based: a player skipped two turns in a row (Task #27). */
    CONSECUTIVE_SKIPS,
    /** Turn-based: both players skipped → draw (Task #27). */
    BOTH_SKIPPED
}
