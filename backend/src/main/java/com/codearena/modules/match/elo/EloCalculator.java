package com.codearena.modules.match.elo;

import com.codearena.modules.match.engine.port.EloSettlementPort.EloSettlement;
import com.codearena.modules.match.engine.port.EloSettlementPort.PlayerEloChange;
import com.codearena.modules.match.entity.MatchOutcome;

/**
 * The ELO formula agreed in api-contract 7.2.5 (standard Elo, {@code K = 32}). Pure functions, no I/O.
 *
 * <pre>
 * E_A = 1 / (1 + 10^((R_B − R_A) / 400))      E_B = 1 − E_A
 * S   = 1 (win), 0.5 (draw), 0 (loss)          a forfeit is a loss for the player who forfeits
 * Δ   = Math.round(K × (S − E))                computed separately for each player
 * R'  = max(0, R + Δ)                          chk_users_elo: elo_rating >= 0
 * </pre>
 *
 * <p><b>Rounding.</b> Each delta is rounded on its own with {@link Math#round(double)} (half up, towards
 * +∞), as the contract says. The two deltas are therefore opposite except when the exact value ends in
 * {@code .5}, where they may differ by 1 (e.g. {@code +16.5 → +17}, {@code −16.5 → −16}): accepted by the
 * contract.
 *
 * <p><b>Floor at 0.</b> The returned {@code eloDelta} is always {@code eloAfter − eloBefore}, so a rating that
 * is clamped at 0 reports the change that really happened (e.g. {@code 10 → 0} is {@code −10}, not the
 * theoretical {@code −16}). This keeps {@code elo_history} and {@code users.elo_rating} consistent.
 */
public final class EloCalculator {

    /** Fixed K-factor (api-contract 7.2.5, TC-04: two equal ratings move by ±16). */
    public static final int K_FACTOR = 32;

    private static final double SCALE = 400.0;

    private EloCalculator() {
    }

    /** Expected score of a player rated {@code rating} against {@code opponentRating}, in {@code (0, 1)}. */
    public static double expectedScore(int rating, int opponentRating) {
        return 1.0 / (1.0 + Math.pow(10.0, (opponentRating - rating) / SCALE));
    }

    /**
     * Actual score of player A: 1 for a win (including the opponent's forfeit), 0.5 for a draw, 0 for a
     * loss (including A's own forfeit).
     *
     * @throws IllegalArgumentException for {@code null} or {@link MatchOutcome#CANCELLED}: a cancelled match
     *         never changes ELO
     */
    public static double scoreOfPlayerA(MatchOutcome outcome) {
        if (outcome == null) {
            throw new IllegalArgumentException("A match without an outcome has no ELO result");
        }
        return switch (outcome) {
            case PLAYER_A_WIN, FORFEIT_B -> 1.0;
            case PLAYER_B_WIN, FORFEIT_A -> 0.0;
            case DRAW -> 0.5;
            case CANCELLED -> throw new IllegalArgumentException("A cancelled match never changes ELO");
        };
    }

    /**
     * Raw rating change {@code Math.round(K × (score − expected))}, before the floor at 0.
     */
    public static int delta(double score, double expected) {
        return (int) Math.round(K_FACTOR * (score - expected));
    }

    /**
     * ELO result of a finished match between A (rated {@code ratingA}) and B (rated {@code ratingB}).
     *
     * @throws IllegalArgumentException for a negative rating, or an outcome rejected by
     *         {@link #scoreOfPlayerA(MatchOutcome)}
     */
    public static EloSettlement settle(int ratingA, int ratingB, MatchOutcome outcome) {
        if (ratingA < 0 || ratingB < 0) {
            throw new IllegalArgumentException("ELO ratings are never negative: " + ratingA + ", " + ratingB);
        }
        double scoreA = scoreOfPlayerA(outcome);
        double expectedA = expectedScore(ratingA, ratingB);
        int rawDeltaA = delta(scoreA, expectedA);
        int rawDeltaB = delta(1.0 - scoreA, 1.0 - expectedA);
        return new EloSettlement(change(ratingA, rawDeltaA), change(ratingB, rawDeltaB));
    }

    private static PlayerEloChange change(int before, int rawDelta) {
        int after = Math.max(0, before + rawDelta);
        return new PlayerEloChange(before, after, after - before);
    }
}
