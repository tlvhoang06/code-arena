package com.codearena.modules.match.entity;

/**
 * Values of {@code matches.outcome} (CHECK constraint in V2).
 */
public enum MatchOutcome {
    PLAYER_A_WIN,
    PLAYER_B_WIN,
    DRAW,
    FORFEIT_A,
    FORFEIT_B,
    CANCELLED
}
