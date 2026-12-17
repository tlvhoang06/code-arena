package com.codearena.modules.match.turnbased;

import com.codearena.modules.match.engine.MatchDecision;
import com.codearena.modules.match.engine.MatchFinishReason;
import com.codearena.modules.match.engine.dto.MatchTopicPayloads;
import com.codearena.modules.match.engine.event.MatchTopicMessage;
import com.codearena.modules.match.engine.port.MatchSubmissionLedger;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchTurn;
import com.codearena.modules.match.entity.MatchTurnStatus;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.repository.MatchTurnRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.time.Instant;
import java.util.List;

import static com.codearena.modules.match.turnbased.TurnTestData.MATCH_ID;
import static com.codearena.modules.match.turnbased.TurnTestData.PLAYER_A;
import static com.codearena.modules.match.turnbased.TurnTestData.PLAYER_B;
import static com.codearena.modules.match.turnbased.TurnTestData.START;
import static com.codearena.modules.match.turnbased.TurnTestData.accepted;
import static com.codearena.modules.match.turnbased.TurnTestData.pending;
import static com.codearena.modules.match.turnbased.TurnTestData.rejected;
import static com.codearena.modules.match.turnbased.TurnTestData.submittedTurn;
import static com.codearena.modules.match.turnbased.TurnTestData.systemError;
import static com.codearena.modules.match.turnbased.TurnTestData.turn;
import static com.codearena.modules.match.turnbased.TurnTestData.turnBasedMatch;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** Turn engine: what it writes to {@code match_turns} and announces on {@code /topic/match/{id}}. */
@ExtendWith(MockitoExtension.class)
class TurnBasedEngineTest {

    /** Contract 7.4.1: turn 1 (B) submitted at 05:18:30, turn 2 (A) runs out at 05:28:30. */
    private static final Instant T2 = START.plusSeconds(390);
    private static final Instant T3 = T2.plusSeconds(600);

    @Mock
    private MatchTurnRepository turnRepository;
    @Mock
    private MatchSubmissionLedger submissionLedger;
    @Mock
    private ApplicationEventPublisher eventPublisher;

    private Match match;

    @BeforeEach
    void setUp() {
        match = turnBasedMatch();
    }

    private TurnBasedEngine engine(boolean playerAStarts) {
        return new TurnBasedEngine(turnRepository, submissionLedger, eventPublisher, () -> playerAStarts);
    }

    private TurnBasedEngine engine() {
        return engine(true);
    }

    private void turnsAre(MatchTurn... turns) {
        when(turnRepository.findByMatchIdOrderByTurnNumberAsc(MATCH_ID)).thenReturn(List.of(turns));
    }

    private void savesTurns() {
        when(turnRepository.save(any(MatchTurn.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    private MatchTopicMessage publishedMessage() {
        ArgumentCaptor<MatchTopicMessage> captor = ArgumentCaptor.forClass(MatchTopicMessage.class);
        verify(eventPublisher).publishEvent(captor.capture());
        return captor.getValue();
    }

    private MatchTurn savedTurn() {
        ArgumentCaptor<MatchTurn> captor = ArgumentCaptor.forClass(MatchTurn.class);
        verify(turnRepository).save(captor.capture());
        return captor.getValue();
    }

    @Nested
    class OpenFirstTurn {

        @Test
        void coinFlipForAOpensTurnOneOfAForTenMinutes() {
            turnsAre();
            savesTurns();

            MatchTurn turn = engine(true).openFirstTurn(match, START);

            assertThat(turn).isSameAs(savedTurn());
            assertThat(turn.getMatchId()).isEqualTo(MATCH_ID);
            assertThat(turn.getTurnNumber()).isEqualTo(1);
            assertThat(turn.getPlayerId()).isEqualTo(PLAYER_A);
            assertThat(turn.getStatus()).isEqualTo(MatchTurnStatus.ACTIVE);
            assertThat(turn.getStartedAt()).isEqualTo(START);
            assertThat(turn.getDeadlineAt()).isEqualTo(START.plusSeconds(600));
            MatchTopicMessage message = publishedMessage();
            assertThat(message.matchId()).isEqualTo(MATCH_ID);
            assertThat(message.type()).isEqualTo(MatchTopicPayloads.TURN_CHANGED);
            assertThat(message.data()).isEqualTo(new MatchTopicPayloads.TurnChanged(MATCH_ID, 1, PLAYER_A, START,
                    START.plusSeconds(600), null, 0, 0));
        }

        @Test
        void coinFlipForBOpensTurnOneOfB() {
            turnsAre();
            savesTurns();

            assertThat(engine(false).openFirstTurn(match, START).getPlayerId()).isEqualTo(PLAYER_B);
        }

        @Test
        void theProductionCoinFlipPicksOneOfThePlayers() {
            turnsAre();
            savesTurns();
            TurnBasedEngine production = new TurnBasedEngine(turnRepository, submissionLedger, eventPublisher);

            assertThat(production.openFirstTurn(match, START).getPlayerId()).isIn(PLAYER_A, PLAYER_B);
        }

        @Test
        void onlyForASavedInProgressTurnBasedMatchWithoutTurns() {
            Match solo = Match.privateRoomStarted(7L, PLAYER_A, 1350, PLAYER_B, 1280, false, 1800, 5L, START);
            solo.setId(MATCH_ID);
            assertThatThrownBy(() -> engine().openFirstTurn(solo, START)).isInstanceOf(IllegalArgumentException.class);

            Match unsaved = turnBasedMatch();
            unsaved.setId(null);
            assertThatThrownBy(() -> engine().openFirstTurn(unsaved, START))
                    .isInstanceOf(IllegalArgumentException.class);

            turnsAre(turn(1, PLAYER_A, START));
            assertThatThrownBy(() -> engine().openFirstTurn(match, START)).isInstanceOf(IllegalStateException.class);
            verify(turnRepository, never()).save(any());
            verifyNoInteractions(eventPublisher);
        }
    }

    @Nested
    class Advance {

        @Test
        void contractExampleTurnTwoRunsOutAndTurnThreeOfBStarts() {
            MatchTurn turn1 = submittedTurn(1, PLAYER_B, START, T2);
            MatchTurn turn2 = turn(2, PLAYER_A, T2);
            turnsAre(turn1, turn2);
            savesTurns();

            MatchDecision decision = engine().advance(match, List.of(), null, null, T3);

            assertThat(decision).isEqualTo(MatchDecision.nextTurn());
            assertThat(turn2.getStatus()).isEqualTo(MatchTurnStatus.SKIPPED);
            assertThat(turn2.getCompletedAt()).isEqualTo(T3);
            MatchTurn turn3 = savedTurn();
            assertThat(turn3.getTurnNumber()).isEqualTo(3);
            assertThat(turn3.getPlayerId()).isEqualTo(PLAYER_B);
            assertThat(turn3.getStartedAt()).isEqualTo(T3);
            assertThat(turn3.getDeadlineAt()).isEqualTo(Instant.parse("2026-11-30T05:38:30Z"));
            // Exactly the TURN_CHANGED example of api-contract 9.2.
            assertThat(publishedMessage().data()).isEqualTo(new MatchTopicPayloads.TurnChanged(MATCH_ID, 3,
                    PLAYER_B, Instant.parse("2026-11-30T05:28:30Z"), Instant.parse("2026-11-30T05:38:30Z"),
                    MatchTurnStatus.SKIPPED, 1, 0));
        }

        @Test
        void lateSweepClosesAtTheDeadlineButGivesTheNextPlayerAFullTurnFromNow() {
            MatchTurn turn1 = turn(1, PLAYER_A, START);
            turnsAre(turn1);
            savesTurns();
            Instant now = turn1.getDeadlineAt().plusSeconds(300);

            engine().advance(match, List.of(), null, null, now);

            assertThat(turn1.getCompletedAt()).isEqualTo(turn1.getDeadlineAt());
            MatchTurn turn2 = savedTurn();
            assertThat(turn2.getStartedAt()).isEqualTo(now);
            assertThat(turn2.getDeadlineAt()).isEqualTo(now.plusSeconds(600));
        }

        @Test
        void aWrongAnswerPassesTheTurnAtTheTimeOfTheVerdict() {
            MatchTurn turn1 = turn(1, PLAYER_A, START);
            turnsAre(turn1);
            savesTurns();
            Instant now = START.plusSeconds(240);

            MatchDecision decision = engine().advance(match,
                    List.of(rejected(10, PLAYER_A, START.plusSeconds(200), now.minusSeconds(1))), null, null, now);

            assertThat(decision).isEqualTo(MatchDecision.nextTurn());
            assertThat(turn1.getStatus()).isEqualTo(MatchTurnStatus.SUBMITTED);
            assertThat(turn1.getCompletedAt()).isEqualTo(now);
            assertThat(savedTurn().getPlayerId()).isEqualTo(PLAYER_B);
            assertThat(publishedMessage().data()).isEqualTo(new MatchTopicPayloads.TurnChanged(MATCH_ID, 2,
                    PLAYER_B, now, now.plusSeconds(600), MatchTurnStatus.SUBMITTED, 0, 0));
        }

        @Test
        void acceptedFinishesWithoutOpeningAnotherTurn() {
            MatchTurn turn1 = turn(1, PLAYER_A, START);
            turnsAre(turn1);
            Instant now = START.plusSeconds(240);

            MatchDecision decision = engine().advance(match,
                    List.of(accepted(10, PLAYER_A, START.plusSeconds(200), now)), null, null, now);

            assertThat(decision).isEqualTo(MatchDecision.finish(MatchOutcome.PLAYER_A_WIN,
                    MatchFinishReason.ACCEPTED_FIRST));
            assertThat(turn1.getStatus()).isEqualTo(MatchTurnStatus.SUBMITTED);
            assertThat(turn1.getCompletedAt()).isEqualTo(now);
            verify(turnRepository, never()).save(any());
            verifyNoInteractions(eventPublisher);
        }

        @Test
        void nothingHappensWhileTheTurnGoesOn() {
            MatchTurn turn1 = turn(1, PLAYER_A, START);
            turnsAre(turn1);

            MatchDecision decision = engine().advance(match, List.of(pending(10, PLAYER_A, START.plusSeconds(5))),
                    null, null, START.plusSeconds(10));

            assertThat(decision).isEqualTo(MatchDecision.waitForJudge());
            assertThat(turn1.isActive()).isTrue();
            verify(turnRepository, never()).save(any());
            verifyNoInteractions(eventPublisher);
        }

        @Test
        void aMatchWithoutActiveTurnIsLeftAlone() {
            turnsAre(submittedTurn(1, PLAYER_A, START, T2));

            assertThat(engine().advance(match, List.of(), null, null, T3)).isEqualTo(MatchDecision.keepPlaying());
            verify(turnRepository, never()).save(any());
            verifyNoInteractions(eventPublisher);
        }
    }

    @Test
    void previewDecidesWithoutWritingAnything() {
        MatchTurn turn1 = turn(1, PLAYER_A, START);
        turnsAre(turn1);

        MatchDecision decision = engine().preview(match, List.of(), null, null, turn1.getDeadlineAt());

        assertThat(decision).isEqualTo(MatchDecision.nextTurn());
        assertThat(turn1.isActive()).isTrue();
        verify(turnRepository, never()).save(any());
        verifyNoInteractions(eventPublisher);
    }

    @Nested
    class CloseOpenTurn {

        @Test
        void aTurnWithASubmissionClosesAsSubmitted() {
            MatchTurn turn1 = turn(1, PLAYER_A, START);
            turnsAre(turn1);
            when(submissionLedger.findByMatch(MATCH_ID)).thenReturn(List.of(pending(10, PLAYER_A, START.plusSeconds(5))));

            engine().closeOpenTurn(match, START.plusSeconds(30));

            assertThat(turn1.getStatus()).isEqualTo(MatchTurnStatus.SUBMITTED);
            assertThat(turn1.getCompletedAt()).isEqualTo(START.plusSeconds(30));
        }

        @Test
        void aTurnWithoutSubmissionClosesAsSkipped() {
            MatchTurn turn1 = turn(1, PLAYER_A, START);
            turnsAre(turn1);
            // B's submission is not a submission of A's turn.
            when(submissionLedger.findByMatch(MATCH_ID)).thenReturn(List.of(pending(10, PLAYER_B, START.plusSeconds(5))));

            engine().closeOpenTurn(match, START.plusSeconds(30));

            assertThat(turn1.getStatus()).isEqualTo(MatchTurnStatus.SKIPPED);
        }

        @Test
        void noOpenTurnIsANoOp() {
            turnsAre(submittedTurn(1, PLAYER_A, START, T2));

            engine().closeOpenTurn(match, T3);

            verifyNoInteractions(submissionLedger);
        }
    }

    @Nested
    class RequireTurnOf {

        @Test
        void thePlayerOfTheTurnMaySubmitBeforeTheDeadline() {
            turnsAre(turn(1, PLAYER_A, START));
            when(submissionLedger.findByMatch(MATCH_ID)).thenReturn(List.of());

            assertThatCode(() -> engine().requireTurnOf(match, PLAYER_A, START.plusSeconds(599)))
                    .doesNotThrowAnyException();
        }

        @Test
        void theOtherPlayerIsRefusedWith409() {
            turnsAre(turn(1, PLAYER_A, START));

            assertThatThrownBy(() -> engine().requireTurnOf(match, PLAYER_B, START.plusSeconds(10)))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(TurnBasedEngine.NOT_YOUR_TURN);
        }

        @Test
        void theTurnIsOverAtItsDeadlineEvenBeforeTheSweepClosesIt() {
            turnsAre(turn(1, PLAYER_A, START));

            assertThatThrownBy(() -> engine().requireTurnOf(match, PLAYER_A, START.plusSeconds(600)))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(TurnBasedEngine.TURN_OVER);
        }

        @Test
        void oneSubmissionPerTurn() {
            turnsAre(turn(1, PLAYER_A, START));
            when(submissionLedger.findByMatch(MATCH_ID)).thenReturn(List.of(pending(10, PLAYER_A, START.plusSeconds(5))));

            assertThatThrownBy(() -> engine().requireTurnOf(match, PLAYER_A, START.plusSeconds(10)))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(TurnBasedEngine.ALREADY_SUBMITTED);
        }

        @Test
        void aSystemErrorDoesNotUseUpTheTurn() {
            turnsAre(turn(1, PLAYER_A, START));
            when(submissionLedger.findByMatch(MATCH_ID)).thenReturn(List.of(
                    systemError(10, PLAYER_A, START.plusSeconds(5), START.plusSeconds(20))));

            assertThatCode(() -> engine().requireTurnOf(match, PLAYER_A, START.plusSeconds(30)))
                    .doesNotThrowAnyException();
        }

        @Test
        void noActiveTurnIsAConflict() {
            turnsAre();

            assertThatThrownBy(() -> engine().requireTurnOf(match, PLAYER_A, START))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(TurnBasedEngine.NO_ACTIVE_TURN);
        }
    }
}
