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
    CANCELLED;

    /**
     * @return the winner's id for this outcome, or {@code null} for {@link #DRAW} / {@link #CANCELLED}.
     *         A forfeit of one player is a win of the other one.
     */
    public Long winnerId(long playerAId, long playerBId) {
        return switch (this) {
            case PLAYER_A_WIN, FORFEIT_B -> playerAId;
            case PLAYER_B_WIN, FORFEIT_A -> playerBId;
            case DRAW, CANCELLED -> null;
        };
    }

    /** Outcome in which {@code playerId} (A or B of the match) loses by forfeit. */
    public static MatchOutcome forfeitOf(Match match, long playerId) {
        return match.getPlayerAId() == playerId ? FORFEIT_A : FORFEIT_B;
    }

    /** Outcome in which {@code playerId} (A or B of the match) wins. */
    public static MatchOutcome winOf(Match match, long playerId) {
        return match.getPlayerAId() == playerId ? PLAYER_A_WIN : PLAYER_B_WIN;
    }
}
