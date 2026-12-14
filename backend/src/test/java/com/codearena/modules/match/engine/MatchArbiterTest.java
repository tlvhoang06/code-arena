package com.codearena.modules.match.engine;

import com.codearena.modules.match.engine.port.MatchSubmissionRecord;
import com.codearena.modules.match.engine.port.MatchSubmissionRecord.JudgeState;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchOutcome;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;

import static com.codearena.modules.match.engine.EngineTestData.NOW;
import static com.codearena.modules.match.engine.EngineTestData.OUTSIDER;
import static com.codearena.modules.match.engine.EngineTestData.PLAYER_A;
import static com.codearena.modules.match.engine.EngineTestData.PLAYER_B;
import static com.codearena.modules.match.engine.EngineTestData.accepted;
import static com.codearena.modules.match.engine.EngineTestData.inProgressMatch;
import static com.codearena.modules.match.engine.EngineTestData.pending;
import static com.codearena.modules.match.engine.EngineTestData.readyMatch;
import static com.codearena.modules.match.engine.EngineTestData.rejected;
import static com.codearena.modules.match.engine.EngineTestData.systemError;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MatchArbiterTest {

    /** Started at NOW, ends at NOW + 1800s. */
    private final Match match = inProgressMatch(NOW);
    private final Instant end = NOW.plusSeconds(1800);

    private MatchDecision decide(List<MatchSubmissionRecord> submissions, Instant now) {
        return MatchArbiter.decide(match, submissions, null, null, now);
    }

    private static Instant at(long secondsAfterStart) {
        return NOW.plusSeconds(secondsAfterStart);
    }

    @Test
    void nothingHappenedKeepsPlaying() {
        assertThat(decide(List.of(), at(60))).isEqualTo(MatchDecision.keepPlaying());
    }

    @Test
    void onlyAStartedMatchCanBeDecided() {
        assertThatThrownBy(() -> MatchArbiter.decide(readyMatch(NOW), List.of(), null, null, NOW))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Nested
    class AcceptedFirst {

        @Test
        void aSingleAcceptedWins() {
            MatchDecision decision = decide(List.of(accepted(10, PLAYER_B, at(100), at(103))), at(103));

            assertThat(decision).isEqualTo(MatchDecision.finish(MatchOutcome.PLAYER_B_WIN, MatchFinishReason.ACCEPTED_FIRST));
        }

        @Test
        void earlierSubmittedAcceptedWinsEvenIfJudgedLater() {
            // GĐ-02: A submitted first but was judged after B. The earlier submission wins.
            List<MatchSubmissionRecord> submissions = List.of(
                    accepted(11, PLAYER_B, at(105), at(106)),
                    accepted(10, PLAYER_A, at(100), at(110)));

            assertThat(decide(submissions, at(110)))
                    .isEqualTo(MatchDecision.finish(MatchOutcome.PLAYER_A_WIN, MatchFinishReason.ACCEPTED_FIRST));
        }

        @Test
        void sameSubmissionInstantIsBrokenByTheLowestId() {
            List<MatchSubmissionRecord> submissions = List.of(
                    accepted(21, PLAYER_A, at(100), at(104)),
                    accepted(20, PLAYER_B, at(100), at(103)));

            assertThat(decide(submissions, at(104)).outcome()).isEqualTo(MatchOutcome.PLAYER_B_WIN);
        }

        @Test
        void waitsForAnEarlierOpponentSubmissionStillBeingJudged() {
            // A submitted at 100 (still RUNNING); B submitted at 105 and got AC at 106.
            List<MatchSubmissionRecord> submissions = List.of(
                    pending(10, PLAYER_A, at(100), JudgeState.RUNNING),
                    accepted(11, PLAYER_B, at(105), at(106)));

            assertThat(decide(submissions, at(107))).isEqualTo(MatchDecision.waitForJudge());
            assertThat(decide(submissions, at(120))).isEqualTo(MatchDecision.waitForJudge());
        }

        @Test
        void stopsWaitingFifteenSecondsAfterTheAcceptedVerdict() {
            List<MatchSubmissionRecord> submissions = List.of(
                    pending(10, PLAYER_A, at(100), JudgeState.QUEUED),
                    accepted(11, PLAYER_B, at(105), at(106)));

            assertThat(decide(submissions, at(121)))
                    .isEqualTo(MatchDecision.finish(MatchOutcome.PLAYER_B_WIN, MatchFinishReason.ACCEPTED_FIRST));
        }

        @Test
        void theAwaitedSubmissionWinsIfItTurnsOutAccepted() {
            List<MatchSubmissionRecord> submissions = List.of(
                    accepted(10, PLAYER_A, at(100), at(112)),
                    accepted(11, PLAYER_B, at(105), at(106)));

            assertThat(decide(submissions, at(112)).outcome()).isEqualTo(MatchOutcome.PLAYER_A_WIN);
        }

        @Test
        void theAwaitedSubmissionLosesIfItTurnsOutWrong() {
            List<MatchSubmissionRecord> submissions = List.of(
                    rejected(10, PLAYER_A, at(100), at(112)),
                    accepted(11, PLAYER_B, at(105), at(106)));

            assertThat(decide(submissions, at(112)).outcome()).isEqualTo(MatchOutcome.PLAYER_B_WIN);
        }

        @Test
        void doesNotWaitForALaterOpponentSubmissionNorForOwnPendingOnes() {
            List<MatchSubmissionRecord> submissions = List.of(
                    pending(9, PLAYER_B, at(90), JudgeState.RUNNING),      // own earlier one: cannot change the winner
                    accepted(10, PLAYER_B, at(100), at(102)),
                    pending(11, PLAYER_A, at(101), JudgeState.QUEUED));   // later than the AC: too late anyway

            assertThat(decide(submissions, at(102)).outcome()).isEqualTo(MatchOutcome.PLAYER_B_WIN);
        }

        @Test
        void systemErrorIsNeitherAWinNorABlocker() {
            List<MatchSubmissionRecord> submissions = List.of(
                    systemError(10, PLAYER_A, at(100), at(115)),
                    accepted(11, PLAYER_B, at(105), at(106)));

            assertThat(decide(submissions, at(115)).outcome()).isEqualTo(MatchOutcome.PLAYER_B_WIN);
            assertThat(decide(List.of(systemError(10, PLAYER_A, at(100), at(115))), at(116)))
                    .isEqualTo(MatchDecision.keepPlaying());
        }

        @Test
        void submissionsAfterTheEndOrFromOtherUsersAreIgnored() {
            List<MatchSubmissionRecord> submissions = List.of(
                    accepted(10, OUTSIDER, at(50), at(51)),
                    accepted(11, PLAYER_A, end, end.plusSeconds(1)));

            assertThat(decide(submissions, at(60))).isEqualTo(MatchDecision.keepPlaying());
            assertThat(decide(submissions, end.plusSeconds(1)))
                    .isEqualTo(MatchDecision.finish(MatchOutcome.DRAW, MatchFinishReason.TIME_EXPIRED));
        }

        @Test
        void acceptedWithoutJudgedAtIsDecidedFromNow() {
            MatchSubmissionRecord acceptedNoTimestamp = new MatchSubmissionRecord(
                    11, EngineTestData.MATCH_ID, PLAYER_B, at(105), JudgeState.COMPLETED, true, null);
            List<MatchSubmissionRecord> submissions = List.of(
                    pending(10, PLAYER_A, at(100), JudgeState.RUNNING), acceptedNoTimestamp);

            assertThat(decide(submissions, at(500))).isEqualTo(MatchDecision.waitForJudge());
        }
    }

    @Nested
    class Forfeit {

        @Test
        void aPassedDisconnectDeadlineForfeitsThatPlayer() {
            ForfeitDeadline a = new ForfeitDeadline(at(400), MatchFinishReason.OPPONENT_DISCONNECTED);

            assertThat(MatchArbiter.decide(match, List.of(), a, null, at(400)))
                    .isEqualTo(MatchDecision.finish(MatchOutcome.FORFEIT_A, MatchFinishReason.OPPONENT_DISCONNECTED));
            assertThat(MatchArbiter.decide(match, List.of(), a, null, at(399)))
                    .isEqualTo(MatchDecision.keepPlaying());
        }

        @Test
        void tabLeaveDeadlineForfeitsPlayerB() {
            ForfeitDeadline b = new ForfeitDeadline(at(130), MatchFinishReason.OPPONENT_TAB_LEAVE);

            assertThat(MatchArbiter.decide(match, List.of(), null, b, at(131)))
                    .isEqualTo(MatchDecision.finish(MatchOutcome.FORFEIT_B, MatchFinishReason.OPPONENT_TAB_LEAVE));
        }

        @Test
        void whenBothAreGoneTheFirstOneToPassTheDeadlineLoses() {
            ForfeitDeadline a = new ForfeitDeadline(at(300), MatchFinishReason.OPPONENT_DISCONNECTED);
            ForfeitDeadline b = new ForfeitDeadline(at(250), MatchFinishReason.OPPONENT_TAB_LEAVE);

            assertThat(MatchArbiter.decide(match, List.of(), a, b, at(301)))
                    .isEqualTo(MatchDecision.finish(MatchOutcome.FORFEIT_B, MatchFinishReason.OPPONENT_TAB_LEAVE));
            assertThat(MatchArbiter.decide(match, List.of(), b, a, at(301)))
                    .isEqualTo(MatchDecision.finish(MatchOutcome.FORFEIT_A, MatchFinishReason.OPPONENT_TAB_LEAVE));
        }

        @Test
        void exactlyTheSameDeadlineIsADraw() {
            ForfeitDeadline a = new ForfeitDeadline(at(300), MatchFinishReason.OPPONENT_DISCONNECTED);
            ForfeitDeadline b = new ForfeitDeadline(at(300), MatchFinishReason.OPPONENT_DISCONNECTED);

            assertThat(MatchArbiter.decide(match, List.of(), a, b, at(300)))
                    .isEqualTo(MatchDecision.finish(MatchOutcome.DRAW, MatchFinishReason.BOTH_DISCONNECTED));
        }

        @Test
        void anAcceptedResultTakesPrecedenceOverAForfeit() {
            ForfeitDeadline a = new ForfeitDeadline(at(300), MatchFinishReason.OPPONENT_DISCONNECTED);

            assertThat(MatchArbiter.decide(match, List.of(accepted(10, PLAYER_A, at(200), at(201))), a, null, at(301)))
                    .isEqualTo(MatchDecision.finish(MatchOutcome.PLAYER_A_WIN, MatchFinishReason.ACCEPTED_FIRST));
        }

        @Test
        void aDeadlineAtOrAfterTheEndIsLeftToTheTimeRule() {
            ForfeitDeadline a = new ForfeitDeadline(end, MatchFinishReason.OPPONENT_DISCONNECTED);

            assertThat(MatchArbiter.decide(match, List.of(), a, null, end.plusSeconds(5)))
                    .isEqualTo(MatchDecision.finish(MatchOutcome.DRAW, MatchFinishReason.TIME_EXPIRED));
        }
    }

    @Nested
    class TimeOver {

        @Test
        void noAcceptedAtTheEndIsADraw() {
            List<MatchSubmissionRecord> submissions = List.of(rejected(10, PLAYER_A, at(100), at(101)));

            assertThat(decide(submissions, end.minusSeconds(1))).isEqualTo(MatchDecision.keepPlaying());
            assertThat(decide(submissions, end))
                    .isEqualTo(MatchDecision.finish(MatchOutcome.DRAW, MatchFinishReason.TIME_EXPIRED));
        }

        @Test
        void waitsForSubmissionsMadeBeforeTheEndThatAreStillJudged() {
            List<MatchSubmissionRecord> submissions = List.of(pending(10, PLAYER_A, end.minusSeconds(2), JudgeState.RUNNING));

            assertThat(decide(submissions, end.plusSeconds(14))).isEqualTo(MatchDecision.waitForJudge());
            assertThat(decide(submissions, end.plusSeconds(15)))
                    .isEqualTo(MatchDecision.finish(MatchOutcome.DRAW, MatchFinishReason.TIME_EXPIRED));
        }

        @Test
        void aLastSecondSubmissionJudgedAfterTheEndStillWins() {
            List<MatchSubmissionRecord> submissions = List.of(
                    accepted(10, PLAYER_B, end.minusSeconds(2), end.plusSeconds(4)));

            assertThat(decide(submissions, end.plusSeconds(4)))
                    .isEqualTo(MatchDecision.finish(MatchOutcome.PLAYER_B_WIN, MatchFinishReason.ACCEPTED_FIRST));
        }
    }
}
