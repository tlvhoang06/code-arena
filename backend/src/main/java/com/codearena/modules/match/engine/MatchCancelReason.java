package com.codearena.modules.match.engine;

/**
 * Why a match was cancelled, broadcast as {@code reason} in {@code MATCH_CANCELLED} (api-contract 9.2).
 * A cancelled match never changes ELO.
 */
public enum MatchCancelReason {
    /** At least one player did not confirm Ready within the 15s Ready Check. */
    READY_TIMEOUT,
    /** Both players were ready but no eligible problem exists for them (Adaptive Problem Selection). */
    NO_PROBLEM_AVAILABLE
}
