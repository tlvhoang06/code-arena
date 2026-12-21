package com.codearena.modules.match.engine;

import com.codearena.common.api.ApiException;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.exception.MatchExceptions;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.test.util.ReflectionTestUtils;

import static com.codearena.modules.match.engine.EngineTestData.NOW;
import static com.codearena.modules.match.engine.EngineTestData.OUTSIDER;
import static com.codearena.modules.match.engine.EngineTestData.PLAYER_A;
import static com.codearena.modules.match.engine.EngineTestData.PLAYER_B;
import static com.codearena.modules.match.engine.EngineTestData.inProgressMatch;
import static com.codearena.modules.match.engine.EngineTestData.readyMatch;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * The match lifecycle state machine: {@code MATCHING → READY → IN_PROGRESS → FINISHED / CANCELLED}, and
 * the transitions of the {@link Match} entity that rely on it.
 */
class MatchLifecycleStateMachineTest {

    @ParameterizedTest(name = "{0} -> {1} allowed = {2}")
    @CsvSource({
            "MATCHING, READY, true",
            "MATCHING, IN_PROGRESS, false",
            "MATCHING, CANCELLED, false",
            "READY, IN_PROGRESS, true",
            "READY, CANCELLED, true",
            "READY, FINISHED, false",
            "READY, MATCHING, false",
            "IN_PROGRESS, FINISHED, true",
            "IN_PROGRESS, CANCELLED, true",
            "IN_PROGRESS, READY, false",
            "FINISHED, CANCELLED, false",
            "FINISHED, IN_PROGRESS, false",
            "CANCELLED, READY, false",
            "CANCELLED, FINISHED, false"
    })
    void onlyTheContractTransitionsAreAllowed(MatchStatus from, MatchStatus to, boolean allowed) {
        assertThat(from.canTransitionTo(to)).isEqualTo(allowed);
    }

    @Test
    void terminalStatusesAreFinishedAndCancelled() {
        assertThat(MatchStatus.FINISHED.isTerminal()).isTrue();
        assertThat(MatchStatus.CANCELLED.isTerminal()).isTrue();
        assertThat(MatchStatus.READY.isTerminal()).isFalse();
        assertThat(MatchStatus.IN_PROGRESS.isTerminal()).isFalse();
    }

    @Test
    void secondReadyPlayerMakesBothReady() {
        Match match = readyMatch(NOW);

        assertThat(match.markReady(PLAYER_B)).isFalse();
        assertThat(match.isReady(PLAYER_B)).isTrue();
        assertThat(match.isReady(PLAYER_A)).isFalse();
        assertThat(match.markReady(PLAYER_A)).isTrue();
        assertThat(match.bothReady()).isTrue();
    }

    @Test
    void readyTwiceIsAConflict() {
        Match match = readyMatch(NOW);
        match.markReady(PLAYER_A);

        assertThatThrownBy(() -> match.markReady(PLAYER_A))
                .isInstanceOf(MatchConflictException.class)
                .hasMessage("Player is already ready");
    }

    @Test
    void readyOutsideReadyCheckIsAConflict() {
        Match match = inProgressMatch(NOW);

        assertThatThrownBy(() -> match.markReady(PLAYER_A))
                .isInstanceOf(MatchConflictException.class)
                .hasMessage("Match is not in Ready Check");
    }

    @Test
    void readyOfAnOutsiderIsRejected() {
        Match match = readyMatch(NOW);

        assertThatThrownBy(() -> match.markReady(OUTSIDER)).isInstanceOf(IllegalArgumentException.class);
        assertThat(match.isReady(OUTSIDER)).isFalse();
    }

    @Test
    void startRevealsTheProblemAndStartsTheServerClock() {
        Match match = readyMatch(NOW, null);
        assertThat(match.serverEndTime()).isNull();

        match.start(7L, NOW);

        assertThat(match.getStatus()).isEqualTo(MatchStatus.IN_PROGRESS);
        assertThat(match.getProblemId()).isEqualTo(7L);
        assertThat(match.getStartedAt()).isEqualTo(NOW);
        assertThat(match.serverEndTime()).isEqualTo(NOW.plusSeconds(1800));
    }

    @Test
    void startingTwiceIsAnInvalidTransition() {
        Match match = inProgressMatch(NOW);

        assertThatThrownBy(() -> match.start(5L, NOW))
                .isInstanceOf(MatchConflictException.class)
                .hasMessage("Invalid match status transition: IN_PROGRESS -> IN_PROGRESS");
    }

    @Test
    void cancelSetsCancelledOutcomeWithoutWinner() {
        Match match = readyMatch(NOW);

        match.cancel(NOW.plusSeconds(15));

        assertThat(match.getStatus()).isEqualTo(MatchStatus.CANCELLED);
        assertThat(match.getOutcome()).isEqualTo(MatchOutcome.CANCELLED);
        assertThat(match.getWinnerId()).isNull();
        assertThat(match.getEndedAt()).isEqualTo(NOW.plusSeconds(15));
        assertThat(match.isCompleted()).isTrue();
    }

    @Test
    void aCompletedMatchCannotBeCancelledOrFinishedAgain() {
        Match match = inProgressMatch(NOW);
        match.finish(MatchOutcome.PLAYER_A_WIN, NOW.plusSeconds(60));

        assertThatThrownBy(() -> match.cancel(NOW)).isInstanceOf(MatchConflictException.class);
        assertThatThrownBy(() -> match.finish(MatchOutcome.DRAW, NOW)).isInstanceOf(MatchConflictException.class);
        assertThat(match.getOutcome()).isEqualTo(MatchOutcome.PLAYER_A_WIN);
    }

    @Test
    void finishingBeforeTheStartIsAnInvalidTransition() {
        Match match = readyMatch(NOW);

        assertThatThrownBy(() -> match.finish(MatchOutcome.DRAW, NOW))
                .isInstanceOf(MatchConflictException.class)
                .hasMessage("Invalid match status transition: READY -> FINISHED");
    }

    @Test
    void finishNeedsARealResult() {
        Match match = inProgressMatch(NOW);

        assertThatThrownBy(() -> match.finish(MatchOutcome.CANCELLED, NOW)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> match.finish(null, NOW)).isInstanceOf(IllegalArgumentException.class);
        assertThat(match.getStatus()).isEqualTo(MatchStatus.IN_PROGRESS);
    }

    @ParameterizedTest(name = "{0} -> winner {1}")
    @CsvSource({
            "PLAYER_A_WIN, 1",
            "FORFEIT_B, 1",
            "PLAYER_B_WIN, 2",
            "FORFEIT_A, 2",
            "DRAW, "
    })
    void finishDerivesTheWinnerFromTheOutcome(MatchOutcome outcome, Long expectedWinner) {
        Match match = inProgressMatch(NOW);

        match.finish(outcome, NOW.plusSeconds(100));

        assertThat(match.getStatus()).isEqualTo(MatchStatus.FINISHED);
        assertThat(match.getOutcome()).isEqualTo(outcome);
        assertThat(match.getWinnerId()).isEqualTo(expectedWinner);
        assertThat(match.getEndedAt()).isEqualTo(NOW.plusSeconds(100));
    }

    @Test
    void aPlayerIsNeverMatchedAgainstThemselves() {
        // Mirrors CHECK (player_a_id <> player_b_id) of V2, before the row ever reaches the database.
        assertThatThrownBy(() -> Match.soloRankedReadyCheck(PLAYER_A, 1350, PLAYER_A, 1350, 5L, NOW,
                NOW.plusSeconds(15)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void theOpponentOfAnOutsiderDoesNotExist() {
        Match match = inProgressMatch(NOW);

        assertThat(match.opponentOf(PLAYER_A)).isEqualTo(PLAYER_B);
        assertThat(match.opponentOf(PLAYER_B)).isEqualTo(PLAYER_A);
        assertThatThrownBy(() -> match.opponentOf(OUTSIDER)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void outcomeHelpersPointAtTheRightSide() {
        Match match = inProgressMatch(NOW);

        assertThat(MatchOutcome.winOf(match, PLAYER_A)).isEqualTo(MatchOutcome.PLAYER_A_WIN);
        assertThat(MatchOutcome.winOf(match, PLAYER_B)).isEqualTo(MatchOutcome.PLAYER_B_WIN);
        assertThat(MatchOutcome.forfeitOf(match, PLAYER_A)).isEqualTo(MatchOutcome.FORFEIT_A);
        assertThat(MatchOutcome.forfeitOf(match, PLAYER_B)).isEqualTo(MatchOutcome.FORFEIT_B);
        assertThat(MatchOutcome.CANCELLED.winnerId(PLAYER_A, PLAYER_B)).isNull();
    }

    @Test
    void eloIsRecordedOnceOnAFinishedRankedMatch() {
        Match match = inProgressMatch(NOW);
        match.finish(MatchOutcome.PLAYER_A_WIN, NOW.plusSeconds(100));

        match.recordEloSettlement(1363, 1267);

        assertThat(match.isEloApplied()).isTrue();
        assertThat(match.getPlayerAEloAfter()).isEqualTo(1363);
        assertThat(match.getPlayerBEloAfter()).isEqualTo(1267);
        assertThatThrownBy(() -> match.recordEloSettlement(1363, 1267))
                .isInstanceOf(ApiException.class)
                .hasMessage(MatchExceptions.ALREADY_COMPLETED);
    }

    @Test
    void eloIsNeverRecordedOnAMatchThatIsNotFinishedOrNotRanked() {
        Match running = inProgressMatch(NOW);
        Match unranked = inProgressMatch(NOW);
        unranked.finish(MatchOutcome.DRAW, NOW.plusSeconds(100));
        ReflectionTestUtils.setField(unranked, "ranked", false);

        assertThatThrownBy(() -> running.recordEloSettlement(1363, 1267)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> unranked.recordEloSettlement(1347, 1283)).isInstanceOf(IllegalStateException.class);
        assertThat(running.isEloApplied()).isFalse();
        assertThat(unranked.getPlayerAEloAfter()).isNull();
    }
}
