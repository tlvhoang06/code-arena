package com.codearena.modules.match.elo.port;

import java.time.Instant;

/**
 * Write access to the players' ELO and win/loss/draw counters ({@code users.elo_rating},
 * {@code wins_count}, {@code losses_count}, {@code draws_count}) for the ELO settlement (Task #20).
 *
 * <p>The match module must not use the user module's entity or repository. Until the user module offers an
 * internal service for this, {@link com.codearena.modules.match.elo.adapter.JdbcPlayerRatingStore} does it
 * with plain SQL; swap the adapter, not the settlement logic, when that service exists.
 *
 * <p>Both methods must run inside the caller's transaction (the one that finishes the match).
 */
public interface PlayerRatingStore {

    /**
     * Locks the {@code users} rows of both players ({@code SELECT ... FOR UPDATE}, in ascending id order so
     * two settlements can never wait on each other in a cycle) and returns their current ratings.
     *
     * @throws IllegalStateException if a player no longer exists
     */
    PlayerRatings lockRatings(long playerAId, long playerBId);

    /**
     * Sets the new rating of a player and adds one to the counter of {@code result}. Must follow
     * {@link #lockRatings} in the same transaction.
     *
     * @throws IllegalStateException if the player no longer exists
     */
    void applyResult(long userId, int newRating, GameResult result, Instant updatedAt);

    /** Current ratings of player A and player B, read under the row locks. */
    record PlayerRatings(int playerA, int playerB) {
    }

    /** Result of a match from one player's point of view; selects the counter to increment. */
    enum GameResult {
        WIN,
        LOSS,
        DRAW;

        /** {@code 1 → WIN}, {@code 0.5 → DRAW}, {@code 0 → LOSS} (the ELO actual score). */
        public static GameResult ofScore(double score) {
            if (score == 1.0) {
                return WIN;
            }
            if (score == 0.0) {
                return LOSS;
            }
            if (score == 0.5) {
                return DRAW;
            }
            throw new IllegalArgumentException("Not an ELO score: " + score);
        }
    }
}
