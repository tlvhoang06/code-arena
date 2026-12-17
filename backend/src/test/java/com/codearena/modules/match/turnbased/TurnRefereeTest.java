package com.codearena.modules.match.turnbased;

import com.codearena.modules.match.engine.ForfeitDeadline;
import com.codearena.modules.match.engine.MatchDecision;
import com.codearena.modules.match.engine.MatchFinishReason;
import com.codearena.modules.match.engine.port.MatchSubmissionRecord;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.MatchTurn;
import com.codearena.modules.match.entity.MatchTurnStatus;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static com.codearena.modules.match.turnbased.TurnTestData.PLAYER_A;
import static com.codearena.modules.match.turnbased.TurnTestData.PLAYER_B;
import static com.codearena.modules.match.turnbased.TurnTestData.PROBLEM_ID;
import static com.codearena.modules.match.turnbased.TurnTestData.START;
import static com.codearena.modules.match.turnbased.TurnTestData.accepted;
import static com.codearena.modules.match.turnbased.TurnTestData.disconnectedAt;
import static com.codearena.modules.match.turnbased.TurnTestData.pending;
import static com.codearena.modules.match.turnbased.TurnTestData.rejected;
import static com.codearena.modules.match.turnbased.TurnTestData.skippedTurn;
import static com.codearena.modules.match.turnbased.TurnTestData.submittedTurn;
import static com.codearena.modules.match.turnbased.TurnTestData.systemError;
import static com.codearena.modules.match.turnbased.TurnTestData.turn;
import static com.codearena.modules.match.turnbased.TurnTestData.turnBasedMatch;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Rules of a TURN_BASED match (FR-11, GĐ-04, api-contract 7.4) as decided by NV for Task #27: AC in one's own
 * turn wins, a judged non-AC ends the turn, 6 turns at most, 2 own skips in a row lose, both players skipping
 * their latest turn is a draw.
 */
class TurnRefereeTest {

    /** Turn 1 belongs to A in these tests unless stated otherwise. */
    private static final Instant DEADLINE_1 = START.plus(TurnBasedRules.TURN_DURATION);

    private static TurnDecision decide(List<MatchTurn> turns, List<MatchSubmissionRecord> submissions, Instant now) {
        return decide(turns, submissions, null, null, now);
    }

    private static TurnDecision decide(List<MatchTurn> turns, List<MatchSubmissionRecord> submissions,
                                       ForfeitDeadline deadlineA, ForfeitDeadline deadlineB, Instant now) {
        return TurnReferee.decide(turnBasedMatch(), TurnHistory.of(turns), submissions, deadlineA, deadlineB, now);
    }

    private static List<MatchTurn> firstTurnOfA() {
        return List.of(turn(1, PLAYER_A, START));
    }

    @Nested
    class Guards {

        @Test
        void onlyAnInProgressTurnBasedMatchIsDecidedByTurns() {
            Match solo = Match.privateRoomStarted(7L, PLAYER_A, 1350, PLAYER_B, 1280, false, 1800, PROBLEM_ID, START);
            assertThatThrownBy(() -> TurnReferee.decide(solo, TurnHistory.of(List.of()), List.of(), null, null, START))
                    .isInstanceOf(IllegalArgumentException.class);

            Match finished = turnBasedMatch();
            finished.finish(MatchOutcome.DRAW, START);
            assertThatThrownBy(() -> TurnReferee.decide(finished, TurnHistory.of(List.of()), List.of(), null, null,
                    START)).isInstanceOf(IllegalArgumentException.class);
        }

        @Test
        void noActiveTurnKeepsPlaying() {
            assertThat(decide(List.of(), List.of(), START.plusSeconds(5)).kind()).isEqualTo(MatchDecision.Kind.CONTINUE);
            assertThat(decide(List.of(submittedTurn(1, PLAYER_A, START, START.plusSeconds(5))), List.of(),
                    START.plusSeconds(10)).closesTurn()).isFalse();
        }

        @Test
        void quietTurnBeforeItsDeadlineKeepsPlaying() {
            TurnDecision decision = decide(firstTurnOfA(), List.of(), DEADLINE_1.minusSeconds(1));

            assertThat(decision).isEqualTo(TurnDecision.keepPlaying());
            assertThat(decision.toMatchDecision()).isEqualTo(MatchDecision.keepPlaying());
        }
    }

    @Nested
    class Accepted {

        @Test
        void acceptedInOwnTurnWinsAndClosesTheTurnAsSubmitted() {
            Instant now = START.plusSeconds(200);

            TurnDecision decision = decide(firstTurnOfA(),
                    List.of(accepted(10, PLAYER_A, START.plusSeconds(180), now)), now);

            assertThat(decision).isEqualTo(TurnDecision.finish(MatchTurnStatus.SUBMITTED, now,
                    MatchOutcome.PLAYER_A_WIN, MatchFinishReason.ACCEPTED_FIRST));
            assertThat(decision.toMatchDecision())
                    .isEqualTo(MatchDecision.finish(MatchOutcome.PLAYER_A_WIN, MatchFinishReason.ACCEPTED_FIRST));
        }

        @Test
        void playerBWinsInTheirOwnTurn() {
            Instant now = START.plusSeconds(800);
            List<MatchTurn> turns = List.of(submittedTurn(1, PLAYER_A, START, START.plusSeconds(300)),
                    turn(2, PLAYER_B, START.plusSeconds(300)));

            TurnDecision decision = decide(turns, List.of(
                    rejected(10, PLAYER_A, START.plusSeconds(100), START.plusSeconds(300)),
                    accepted(11, PLAYER_B, START.plusSeconds(700), now)), now);

            assertThat(decision.outcome()).isEqualTo(MatchOutcome.PLAYER_B_WIN);
            assertThat(decision.reason()).isEqualTo(MatchFinishReason.ACCEPTED_FIRST);
        }

        @Test
        void aVerdictArrivingAfterTheDeadlineStillWinsWhenSubmittedInTime() {
            Instant now = DEADLINE_1.plusSeconds(5);

            TurnDecision decision = decide(firstTurnOfA(),
                    List.of(accepted(10, PLAYER_A, DEADLINE_1.minusSeconds(2), now)), now);

            assertThat(decision.outcome()).isEqualTo(MatchOutcome.PLAYER_A_WIN);
        }

        @Test
        void aSystemErrorBeforeTheAcceptedIsNotDecisive() {
            Instant now = START.plusSeconds(300);

            TurnDecision decision = decide(firstTurnOfA(), List.of(
                    systemError(10, PLAYER_A, START.plusSeconds(100), START.plusSeconds(110)),
                    accepted(11, PLAYER_A, START.plusSeconds(200), now)), now);

            assertThat(decision.outcome()).isEqualTo(MatchOutcome.PLAYER_A_WIN);
        }

        @Test
        void onlyTheFirstDecisiveSubmissionCounts() {
            // Two submissions raced past the one-per-turn check: the earlier one (WA) decides the turn.
            Instant now = START.plusSeconds(300);

            TurnDecision decision = decide(firstTurnOfA(), List.of(
                    accepted(11, PLAYER_A, START.plusSeconds(200), now),
                    rejected(10, PLAYER_A, START.plusSeconds(150), START.plusSeconds(250))), now);

            assertThat(decision).isEqualTo(TurnDecision.nextTurn(MatchTurnStatus.SUBMITTED, now));
        }

        @Test
        void submissionsOutsideTheCurrentTurnOfItsPlayerAreIgnored() {
            Instant now = START.plusSeconds(300);
            List<MatchTurn> turns = List.of(submittedTurn(1, PLAYER_B, START.minusSeconds(600), START),
                    turn(2, PLAYER_A, START));

            TurnDecision decision = decide(turns, List.of(
                    // Opponent's AC made during A's turn (it raced the turn change): not their turn, ignored.
                    accepted(10, PLAYER_B, START.plusSeconds(100), START.plusSeconds(120)),
                    // A's own submission from before the turn started: not part of this turn.
                    accepted(11, PLAYER_A, START.minusSeconds(1), START.plusSeconds(5))), now);

            assertThat(decision).isEqualTo(TurnDecision.keepPlaying());
        }
    }

    @Nested
    class TurnEnd {

        @Test
        void aJudgedWrongAnswerEndsTheTurnAtOnce() {
            Instant now = START.plusSeconds(390);

            TurnDecision decision = decide(firstTurnOfA(),
                    List.of(rejected(10, PLAYER_A, START.plusSeconds(380), now)), now);

            assertThat(decision).isEqualTo(TurnDecision.nextTurn(MatchTurnStatus.SUBMITTED, now));
            assertThat(decision.toMatchDecision()).isEqualTo(MatchDecision.nextTurn());
        }

        @Test
        void aSubmissionBeingJudgedBeforeTheDeadlineIsWaitedFor() {
            TurnDecision decision = decide(firstTurnOfA(),
                    List.of(pending(10, PLAYER_A, START.plusSeconds(100))), START.plusSeconds(105));

            assertThat(decision).isEqualTo(TurnDecision.waitForJudge());
            assertThat(decision.toMatchDecision()).isEqualTo(MatchDecision.waitForJudge());
        }

        @Test
        void aSubmissionStillJudgedAtTheDeadlineIsWaitedForFifteenSecondsThenTheTurnIsSubmitted() {
            List<MatchSubmissionRecord> judging = List.of(pending(10, PLAYER_A, DEADLINE_1.minusSeconds(1)));

            assertThat(decide(firstTurnOfA(), judging, DEADLINE_1.plusSeconds(14)))
                    .isEqualTo(TurnDecision.waitForJudge());
            Instant afterWait = DEADLINE_1.plusSeconds(15);
            assertThat(decide(firstTurnOfA(), judging, afterWait))
                    .isEqualTo(TurnDecision.nextTurn(MatchTurnStatus.SUBMITTED, afterWait));
        }

        @Test
        void aSystemErrorLetsThePlayerSubmitAgainWithinTheTurn() {
            TurnDecision decision = decide(firstTurnOfA(),
                    List.of(systemError(10, PLAYER_A, START.plusSeconds(100), START.plusSeconds(115))),
                    START.plusSeconds(120));

            assertThat(decision).isEqualTo(TurnDecision.keepPlaying());
        }

        @Test
        void aTurnWithOnlySystemErrorsIsSubmittedNotSkippedAtItsDeadline() {
            // The player acted; a judge failure must not count as a skip (it is never a loss).
            TurnDecision decision = decide(firstTurnOfA(),
                    List.of(systemError(10, PLAYER_A, START.plusSeconds(100), START.plusSeconds(115))), DEADLINE_1);

            assertThat(decision).isEqualTo(TurnDecision.nextTurn(MatchTurnStatus.SUBMITTED, DEADLINE_1));
        }

        @Test
        void aTurnWithoutSubmissionIsSkippedAtItsStoredDeadline() {
            // Scheduler late (or backend restarted): the turn still closes at its deadline, not "now".
            Instant now = DEADLINE_1.plusSeconds(42);

            TurnDecision decision = decide(firstTurnOfA(), List.of(), now);

            assertThat(decision).isEqualTo(TurnDecision.nextTurn(MatchTurnStatus.SKIPPED, DEADLINE_1));
        }
    }

    @Nested
    class Skips {

        @Test
        void contractExampleOneSkipOfAThenBContinues() {
            // 7.4.1: turn 1 (B) SUBMITTED at 05:18:30; turn 2 (A) runs out at 05:28:30 → turn 3 is B's.
            Instant t2 = START.plusSeconds(390);
            List<MatchTurn> turns = List.of(submittedTurn(1, PLAYER_B, START, t2), turn(2, PLAYER_A, t2));

            TurnDecision decision = decide(turns, List.of(), t2.plusSeconds(600));

            assertThat(decision).isEqualTo(TurnDecision.nextTurn(MatchTurnStatus.SKIPPED, t2.plusSeconds(600)));
        }

        @Test
        void secondOwnSkipInARowLoses() {
            // A skipped turn 1, B submitted turn 2, A lets turn 3 run out → A forfeits.
            Instant t2 = DEADLINE_1;
            Instant t3 = t2.plusSeconds(60);
            List<MatchTurn> turns = List.of(skippedTurn(1, PLAYER_A, START),
                    submittedTurn(2, PLAYER_B, t2, t3), turn(3, PLAYER_A, t3));

            TurnDecision decision = decide(turns, List.of(), t3.plusSeconds(600));

            assertThat(decision).isEqualTo(TurnDecision.finish(MatchTurnStatus.SKIPPED, t3.plusSeconds(600),
                    MatchOutcome.FORFEIT_A, MatchFinishReason.CONSECUTIVE_SKIPS));
        }

        @Test
        void playerBLosesTheSameWay() {
            Instant t2 = START.plusSeconds(60);
            Instant t3 = t2.plusSeconds(600);
            Instant t4 = t3.plusSeconds(60);
            List<MatchTurn> turns = List.of(submittedTurn(1, PLAYER_A, START, t2), skippedTurn(2, PLAYER_B, t2),
                    submittedTurn(3, PLAYER_A, t3, t4), turn(4, PLAYER_B, t4));

            TurnDecision decision = decide(turns, List.of(), t4.plusSeconds(600));

            assertThat(decision.outcome()).isEqualTo(MatchOutcome.FORFEIT_B);
            assertThat(decision.reason()).isEqualTo(MatchFinishReason.CONSECUTIVE_SKIPS);
        }

        @Test
        void bothPlayersSkippingTheirLatestTurnIsADraw() {
            // A skipped turn 1, B lets turn 2 run out too.
            List<MatchTurn> turns = List.of(skippedTurn(1, PLAYER_A, START), turn(2, PLAYER_B, DEADLINE_1));
            Instant end2 = DEADLINE_1.plusSeconds(600);

            TurnDecision decision = decide(turns, List.of(), end2);

            assertThat(decision).isEqualTo(TurnDecision.finish(MatchTurnStatus.SKIPPED, end2, MatchOutcome.DRAW,
                    MatchFinishReason.BOTH_SKIPPED));
        }

        @Test
        void bothSkippedAlsoAppliesLaterInTheMatch() {
            Instant t2 = START.plusSeconds(60);
            Instant t3 = t2.plusSeconds(600);
            List<MatchTurn> turns = List.of(submittedTurn(1, PLAYER_A, START, t2), skippedTurn(2, PLAYER_B, t2),
                    turn(3, PLAYER_A, t3));

            TurnDecision decision = decide(turns, List.of(), t3.plusSeconds(600));

            assertThat(decision.outcome()).isEqualTo(MatchOutcome.DRAW);
            assertThat(decision.reason()).isEqualTo(MatchFinishReason.BOTH_SKIPPED);
        }

        @Test
        void submittingAfterTheOpponentSkippedIsNoDraw() {
            Instant now = DEADLINE_1.plusSeconds(100);
            List<MatchTurn> turns = List.of(skippedTurn(1, PLAYER_A, START), turn(2, PLAYER_B, DEADLINE_1));

            TurnDecision decision = decide(turns,
                    List.of(rejected(10, PLAYER_B, DEADLINE_1.plusSeconds(50), now)), now);

            assertThat(decision).isEqualTo(TurnDecision.nextTurn(MatchTurnStatus.SUBMITTED, now));
        }
    }

    @Nested
    class LastTurn {

        private List<MatchTurn> fiveSubmittedTurnsThenTurnSix() {
            List<MatchTurn> turns = new ArrayList<>();
            Instant at = START;
            for (int number = 1; number <= 5; number++) {
                long player = number % 2 == 1 ? PLAYER_A : PLAYER_B;
                turns.add(submittedTurn(number, player, at, at.plusSeconds(60)));
                at = at.plusSeconds(60);
            }
            turns.add(turn(6, PLAYER_B, at));
            return turns;
        }

        @Test
        void sixthTurnWithoutAcceptedEndsInADraw() {
            List<MatchTurn> turns = fiveSubmittedTurnsThenTurnSix();
            Instant sixStart = turns.get(5).getStartedAt();
            Instant now = sixStart.plusSeconds(30);

            TurnDecision decision = decide(turns, List.of(rejected(20, PLAYER_B, sixStart.plusSeconds(10), now)), now);

            assertThat(decision).isEqualTo(TurnDecision.finish(MatchTurnStatus.SUBMITTED, now, MatchOutcome.DRAW,
                    MatchFinishReason.TIME_EXPIRED));
        }

        @Test
        void sixthTurnRunningOutIsADrawToo() {
            List<MatchTurn> turns = fiveSubmittedTurnsThenTurnSix();
            Instant deadline = turns.get(5).getDeadlineAt();

            TurnDecision decision = decide(turns, List.of(), deadline);

            assertThat(decision).isEqualTo(TurnDecision.finish(MatchTurnStatus.SKIPPED, deadline, MatchOutcome.DRAW,
                    MatchFinishReason.TIME_EXPIRED));
        }

        @Test
        void sixthTurnAcceptedStillWins() {
            List<MatchTurn> turns = fiveSubmittedTurnsThenTurnSix();
            Instant sixStart = turns.get(5).getStartedAt();
            Instant now = sixStart.plusSeconds(30);

            TurnDecision decision = decide(turns, List.of(accepted(20, PLAYER_B, sixStart.plusSeconds(10), now)), now);

            assertThat(decision.outcome()).isEqualTo(MatchOutcome.PLAYER_B_WIN);
        }
    }

    @Nested
    class Presence {

        @Test
        void aDisconnectedPlayerForfeitsAndTheTurnOfTheOtherClosesAsSkipped() {
            Instant now = START.plusSeconds(200);

            TurnDecision decision = decide(List.of(turn(1, PLAYER_B, START)), List.of(),
                    disconnectedAt(now.minusSeconds(1)), null, now);

            assertThat(decision).isEqualTo(TurnDecision.finish(MatchTurnStatus.SKIPPED, now, MatchOutcome.FORFEIT_A,
                    MatchFinishReason.OPPONENT_DISCONNECTED));
        }

        @Test
        void theTurnClosesAsSubmittedWhenItsPlayerHadSubmitted() {
            Instant now = START.plusSeconds(200);

            TurnDecision decision = decide(firstTurnOfA(), List.of(pending(10, PLAYER_A, START.plusSeconds(150))),
                    null, disconnectedAt(now), now);

            assertThat(decision.outcome()).isEqualTo(MatchOutcome.FORFEIT_B);
            assertThat(decision.closeAs()).isEqualTo(MatchTurnStatus.SUBMITTED);
        }

        @Test
        void bothDisconnectedAtTheSameInstantIsADraw() {
            Instant now = START.plusSeconds(200);

            TurnDecision decision = decide(firstTurnOfA(), List.of(), disconnectedAt(now), disconnectedAt(now), now);

            assertThat(decision.outcome()).isEqualTo(MatchOutcome.DRAW);
            assertThat(decision.reason()).isEqualTo(MatchFinishReason.BOTH_DISCONNECTED);
        }

        @Test
        void acceptedBeatsAForfeitReachedAtTheSameTime() {
            Instant now = START.plusSeconds(200);

            TurnDecision decision = decide(firstTurnOfA(),
                    List.of(accepted(10, PLAYER_A, START.plusSeconds(150), now)), null, disconnectedAt(now), now);

            assertThat(decision.outcome()).isEqualTo(MatchOutcome.PLAYER_A_WIN);
        }

        @Test
        void aDeadlineNotReachedYetChangesNothing() {
            Instant now = START.plusSeconds(200);

            TurnDecision decision = decide(firstTurnOfA(), List.of(), disconnectedAt(now.plusSeconds(1)), null, now);

            assertThat(decision).isEqualTo(TurnDecision.keepPlaying());
        }
    }

    @Test
    void submissionsOfReturnsTheTurnPlayersSubmissionsInOrder() {
        MatchTurn turn = turn(1, PLAYER_A, START);
        MatchSubmissionRecord later = rejected(12, PLAYER_A, START.plusSeconds(20), START.plusSeconds(25));
        MatchSubmissionRecord sameInstantLowerId = rejected(10, PLAYER_A, START.plusSeconds(10), null);
        MatchSubmissionRecord sameInstantHigherId = rejected(11, PLAYER_A, START.plusSeconds(10), null);

        assertThat(TurnReferee.submissionsOf(turn, List.of(later, sameInstantHigherId,
                rejected(13, PLAYER_B, START.plusSeconds(5), null), sameInstantLowerId)))
                .containsExactly(sameInstantLowerId, sameInstantHigherId, later);
    }

    @Test
    void theMatchUnderTestIsTurnBased() {
        Match match = turnBasedMatch();

        assertThat(match.getMode()).isEqualTo(MatchMode.TURN_BASED);
        assertThat(match.isTurnBased()).isTrue();
        assertThat(match.getStatus()).isEqualTo(MatchStatus.IN_PROGRESS);
    }
}
