package com.codearena.modules.match.turnbased;

import com.codearena.modules.match.entity.MatchTurn;
import com.codearena.modules.match.entity.MatchTurnStatus;
import org.junit.jupiter.api.Test;

import java.time.Duration;

import static com.codearena.modules.match.turnbased.TurnTestData.MATCH_ID;
import static com.codearena.modules.match.turnbased.TurnTestData.PLAYER_A;
import static com.codearena.modules.match.turnbased.TurnTestData.START;
import static com.codearena.modules.match.turnbased.TurnTestData.turn;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** The {@code match_turns} row and its one-way ACTIVE → SUBMITTED/SKIPPED transition. */
class MatchTurnTest {

    @Test
    void openCreatesAnActiveTurnWithItsServerDeadline() {
        MatchTurn turn = MatchTurn.open(MATCH_ID, 1, PLAYER_A, START, Duration.ofMinutes(10));

        assertThat(turn.getMatchId()).isEqualTo(MATCH_ID);
        assertThat(turn.getTurnNumber()).isEqualTo(1);
        assertThat(turn.getPlayerId()).isEqualTo(PLAYER_A);
        assertThat(turn.getStatus()).isEqualTo(MatchTurnStatus.ACTIVE);
        assertThat(turn.isActive()).isTrue();
        assertThat(turn.getStartedAt()).isEqualTo(START);
        assertThat(turn.getDeadlineAt()).isEqualTo(START.plusSeconds(600));
        assertThat(turn.getCompletedAt()).isNull();
    }

    @Test
    void openRejectsInvalidValues() {
        assertThatThrownBy(() -> MatchTurn.open(MATCH_ID, 0, PLAYER_A, START, Duration.ofMinutes(10)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> MatchTurn.open(MATCH_ID, 1, PLAYER_A, START, Duration.ZERO))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> MatchTurn.open(MATCH_ID, 1, PLAYER_A, START, Duration.ofSeconds(-1)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void closeIsOneWayAndHappensOnce() {
        MatchTurn turn = turn(1, PLAYER_A, START);

        turn.close(MatchTurnStatus.SKIPPED, turn.getDeadlineAt());

        assertThat(turn.getStatus()).isEqualTo(MatchTurnStatus.SKIPPED);
        assertThat(turn.isSkipped()).isTrue();
        assertThat(turn.isActive()).isFalse();
        assertThat(turn.getCompletedAt()).isEqualTo(START.plusSeconds(600));
        assertThatThrownBy(() -> turn.close(MatchTurnStatus.SUBMITTED, START.plusSeconds(700)))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void aTurnClosesAsSubmittedOrSkippedOnly() {
        MatchTurn turn = turn(1, PLAYER_A, START);

        assertThatThrownBy(() -> turn.close(MatchTurnStatus.ACTIVE, START)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> turn.close(null, START)).isInstanceOf(IllegalArgumentException.class);
        assertThat(turn.isActive()).isTrue();
    }

    @Test
    void coversFromItsStartUntilItsDeadline() {
        MatchTurn turn = turn(1, PLAYER_A, START);

        assertThat(turn.covers(START.minusMillis(1))).isFalse();
        assertThat(turn.covers(START)).isTrue();
        assertThat(turn.covers(START.plusSeconds(599))).isTrue();
        assertThat(turn.covers(START.plusSeconds(600))).isFalse();
    }

    @Test
    void anEarlyCloseEndsTheWindowButALateOneDoesNotExtendIt() {
        MatchTurn early = turn(1, PLAYER_A, START);
        early.close(MatchTurnStatus.SUBMITTED, START.plusSeconds(120));
        assertThat(early.covers(START.plusSeconds(119))).isTrue();
        assertThat(early.covers(START.plusSeconds(120))).isFalse();

        // Closed after the deadline (verdict waited for): submissions after the deadline still do not count.
        MatchTurn late = turn(2, PLAYER_A, START);
        late.close(MatchTurnStatus.SUBMITTED, START.plusSeconds(610));
        assertThat(late.covers(START.plusSeconds(599))).isTrue();
        assertThat(late.covers(START.plusSeconds(605))).isFalse();
    }

    @Test
    void statusKnowsWhetherItIsClosed() {
        assertThat(MatchTurnStatus.ACTIVE.isClosed()).isFalse();
        assertThat(MatchTurnStatus.SUBMITTED.isClosed()).isTrue();
        assertThat(MatchTurnStatus.SKIPPED.isClosed()).isTrue();
    }
}
