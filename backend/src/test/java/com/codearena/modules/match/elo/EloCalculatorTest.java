package com.codearena.modules.match.elo;

import com.codearena.modules.match.elo.port.PlayerRatingStore.GameResult;
import com.codearena.modules.match.engine.port.EloSettlementPort.EloSettlement;
import com.codearena.modules.match.engine.port.EloSettlementPort.PlayerEloChange;
import com.codearena.modules.match.entity.MatchOutcome;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.within;

/**
 * The ELO formula of api-contract 7.2.5 ({@code K = 32}, {@code Math.round} per player, floor at 0), checked
 * against the worked examples of the contract and TC-04.
 */
class EloCalculatorTest {

    @ParameterizedTest(name = "1350 vs 1280, {0} → {1} / {2}")
    @CsvSource({
            "PLAYER_A_WIN, 13, -13",
            "PLAYER_B_WIN, -19, 19",
            "DRAW, -3, 3",
            "FORFEIT_B, 13, -13",
            "FORFEIT_A, -19, 19"
    })
    void matchesTheTableOfTheContract(MatchOutcome outcome, int deltaA, int deltaB) {
        EloSettlement settlement = EloCalculator.settle(1350, 1280, outcome);

        assertThat(settlement.playerA()).isEqualTo(new PlayerEloChange(1350, 1350 + deltaA, deltaA));
        assertThat(settlement.playerB()).isEqualTo(new PlayerEloChange(1280, 1280 + deltaB, deltaB));
    }

    @Test
    void equalRatingsMoveBySixteenAsInTc04() {
        EloSettlement win = EloCalculator.settle(1200, 1200, MatchOutcome.PLAYER_A_WIN);
        EloSettlement draw = EloCalculator.settle(1200, 1200, MatchOutcome.DRAW);

        assertThat(win.playerA()).isEqualTo(new PlayerEloChange(1200, 1216, 16));
        assertThat(win.playerB()).isEqualTo(new PlayerEloChange(1200, 1184, -16));
        assertThat(draw.playerA().eloDelta()).isZero();
        assertThat(draw.playerB().eloDelta()).isZero();
    }

    @Test
    void tc04RatingsOf1200And1230GiveSeventeenToTheUnderdog() {
        // E_A = 1 / (1 + 10^(30/400)) ≈ 0.4569: 32 × 0.5431 = 17.38 → 17; 32 × −0.4569 = −14.62 → −15.
        EloSettlement underdogWins = EloCalculator.settle(1200, 1230, MatchOutcome.PLAYER_A_WIN);
        EloSettlement favouriteWins = EloCalculator.settle(1200, 1230, MatchOutcome.PLAYER_B_WIN);

        assertThat(underdogWins.playerA().eloDelta()).isEqualTo(17);
        assertThat(underdogWins.playerB().eloDelta()).isEqualTo(-17);
        assertThat(favouriteWins.playerA().eloDelta()).isEqualTo(-15);
        assertThat(favouriteWins.playerB().eloDelta()).isEqualTo(15);
    }

    @Test
    void expectedScoresAreComplementary() {
        assertThat(EloCalculator.expectedScore(1350, 1280)).isCloseTo(0.5994, within(0.0001));
        assertThat(EloCalculator.expectedScore(1280, 1350)).isCloseTo(0.4006, within(0.0001));
        assertThat(EloCalculator.expectedScore(1200, 1200)).isEqualTo(0.5);
        assertThat(EloCalculator.expectedScore(1350, 1280) + EloCalculator.expectedScore(1280, 1350))
                .isCloseTo(1.0, within(1e-12));
    }

    @Test
    void ratingNeverGoesBelowZeroAndTheDeltaIsWhatReallyChanged() {
        EloSettlement nearZero = EloCalculator.settle(10, 10, MatchOutcome.PLAYER_B_WIN);
        EloSettlement atZero = EloCalculator.settle(0, 2000, MatchOutcome.PLAYER_B_WIN);

        assertThat(nearZero.playerA()).isEqualTo(new PlayerEloChange(10, 0, -10));   // raw −16, clamped
        assertThat(nearZero.playerB()).isEqualTo(new PlayerEloChange(10, 26, 16));
        assertThat(atZero.playerA()).isEqualTo(new PlayerEloChange(0, 0, 0));
    }

    @Test
    void roundedDeltasNeverDifferByMoreThanOne() {
        for (int ratingA = 0; ratingA <= 3000; ratingA += 37) {
            for (int ratingB = 0; ratingB <= 3000; ratingB += 53) {
                for (MatchOutcome outcome : new MatchOutcome[]{
                        MatchOutcome.PLAYER_A_WIN, MatchOutcome.PLAYER_B_WIN, MatchOutcome.DRAW}) {
                    double scoreA = EloCalculator.scoreOfPlayerA(outcome);
                    double expectedA = EloCalculator.expectedScore(ratingA, ratingB);
                    int rawA = EloCalculator.delta(scoreA, expectedA);
                    int rawB = EloCalculator.delta(1 - scoreA, 1 - expectedA);
                    assertThat(Math.abs(rawA + rawB)).as("%d vs %d, %s", ratingA, ratingB, outcome)
                            .isLessThanOrEqualTo(1);
                    assertThat(Math.abs(rawA)).isLessThanOrEqualTo(EloCalculator.K_FACTOR);
                }
            }
        }
    }

    @Test
    void halfPointsRoundTowardsPositiveInfinity() {
        assertThat(EloCalculator.delta(1.0, 0.484375)).isEqualTo(17);    // 32 × 0.515625 = 16.5 → 17
        assertThat(EloCalculator.delta(0.0, 0.515625)).isEqualTo(-16);   // 32 × −0.515625 = −16.5 → −16
    }

    @Test
    void scoresFollowTheOutcomeFromPlayerAsPointOfView() {
        assertThat(EloCalculator.scoreOfPlayerA(MatchOutcome.PLAYER_A_WIN)).isEqualTo(1.0);
        assertThat(EloCalculator.scoreOfPlayerA(MatchOutcome.FORFEIT_B)).isEqualTo(1.0);
        assertThat(EloCalculator.scoreOfPlayerA(MatchOutcome.DRAW)).isEqualTo(0.5);
        assertThat(EloCalculator.scoreOfPlayerA(MatchOutcome.PLAYER_B_WIN)).isEqualTo(0.0);
        assertThat(EloCalculator.scoreOfPlayerA(MatchOutcome.FORFEIT_A)).isEqualTo(0.0);
    }

    @Test
    void cancelledOrMissingOutcomeHasNoEloResult() {
        assertThatThrownBy(() -> EloCalculator.settle(1200, 1200, MatchOutcome.CANCELLED))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("cancelled");
        assertThatThrownBy(() -> EloCalculator.settle(1200, 1200, null))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void negativeRatingsAreRejected() {
        assertThatThrownBy(() -> EloCalculator.settle(-1, 1200, MatchOutcome.DRAW))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> EloCalculator.settle(1200, -1, MatchOutcome.DRAW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @ParameterizedTest
    @EnumSource(value = MatchOutcome.class, names = "CANCELLED", mode = EnumSource.Mode.EXCLUDE)
    void gameResultsOfBothPlayersMirrorEachOther(MatchOutcome outcome) {
        double scoreA = EloCalculator.scoreOfPlayerA(outcome);
        GameResult resultA = GameResult.ofScore(scoreA);
        GameResult resultB = GameResult.ofScore(1 - scoreA);

        switch (resultA) {
            case WIN -> assertThat(resultB).isEqualTo(GameResult.LOSS);
            case LOSS -> assertThat(resultB).isEqualTo(GameResult.WIN);
            case DRAW -> assertThat(resultB).isEqualTo(GameResult.DRAW);
        }
    }

    @Test
    void gameResultRejectsAScoreThatIsNotOneHalfOrZero() {
        assertThatThrownBy(() -> GameResult.ofScore(0.25)).isInstanceOf(IllegalArgumentException.class);
    }
}
