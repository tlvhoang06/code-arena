package com.codearena.modules.match.turnbased;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;

import static com.codearena.modules.match.turnbased.TurnTestData.PLAYER_A;
import static com.codearena.modules.match.turnbased.TurnTestData.PLAYER_B;
import static com.codearena.modules.match.turnbased.TurnTestData.START;
import static com.codearena.modules.match.turnbased.TurnTestData.skippedTurn;
import static com.codearena.modules.match.turnbased.TurnTestData.submittedTurn;
import static com.codearena.modules.match.turnbased.TurnTestData.turn;
import static org.assertj.core.api.Assertions.assertThat;

/** {@code consecutiveSkips*} and the active turn, derived from {@code match_turns} (api-contract 7.4.1). */
class TurnHistoryTest {

    private static final Instant T1 = START;
    private static final Instant T2 = START.plusSeconds(390);   // 05:18:30, turn 1 submitted early
    private static final Instant T3 = T2.plusSeconds(600);      // 05:28:30, turn 2 ran out

    @Test
    void contractExampleGivesOneSkipForAAndNoneForB() {
        // 7.4.1: turn 1 (B) SUBMITTED, turn 2 (A) SKIPPED, turn 3 (B) ACTIVE.
        TurnHistory history = TurnHistory.of(List.of(
                turn(3, PLAYER_B, T3), submittedTurn(1, PLAYER_B, T1, T2), skippedTurn(2, PLAYER_A, T2)));

        assertThat(history.consecutiveSkips(PLAYER_A)).isEqualTo(1);
        assertThat(history.consecutiveSkips(PLAYER_B)).isZero();
        assertThat(history.active()).hasValueSatisfying(active -> assertThat(active.getTurnNumber()).isEqualTo(3));
        assertThat(history.turns()).extracting(t -> t.getTurnNumber()).containsExactly(1, 2, 3);
    }

    @Test
    void countsOwnSkipsInARowUntilASubmittedTurn() {
        TurnHistory history = TurnHistory.of(List.of(
                submittedTurn(1, PLAYER_A, T1, T2),
                submittedTurn(2, PLAYER_B, T2, T3),
                skippedTurn(3, PLAYER_A, T3),
                submittedTurn(4, PLAYER_B, T3.plusSeconds(600), T3.plusSeconds(700)),
                skippedTurn(5, PLAYER_A, T3.plusSeconds(700))));

        assertThat(history.consecutiveSkips(PLAYER_A)).isEqualTo(2);
        assertThat(history.consecutiveSkips(PLAYER_B)).isZero();
        assertThat(history.active()).isEmpty();
    }

    @Test
    void aSubmittedTurnResetsTheCount() {
        TurnHistory history = TurnHistory.of(List.of(
                skippedTurn(1, PLAYER_A, T1),
                submittedTurn(2, PLAYER_B, T2, T3),
                submittedTurn(3, PLAYER_A, T3, T3.plusSeconds(60))));

        assertThat(history.consecutiveSkips(PLAYER_A)).isZero();
    }

    @Test
    void theActiveTurnIsNotCounted() {
        TurnHistory history = TurnHistory.of(List.of(skippedTurn(1, PLAYER_A, T1), turn(2, PLAYER_B, T2)));

        assertThat(history.consecutiveSkips(PLAYER_B)).isZero();
        assertThat(history.consecutiveSkips(PLAYER_A)).isEqualTo(1);
    }

    @Test
    void emptyHistoryHasNoTurn() {
        TurnHistory history = TurnHistory.of(List.of());

        assertThat(history.active()).isEmpty();
        assertThat(history.last()).isEmpty();
        assertThat(history.consecutiveSkips(PLAYER_A)).isZero();
    }

    @Test
    void aClosedLastTurnMeansNoActiveTurn() {
        TurnHistory history = TurnHistory.of(List.of(submittedTurn(1, PLAYER_A, T1, T2)));

        assertThat(history.active()).isEmpty();
        assertThat(history.last()).isPresent();
    }
}
