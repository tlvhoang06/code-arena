package com.codearena.modules.match.engine;

import com.codearena.common.api.ApiException;
import com.codearena.modules.match.engine.dto.FinishResponse;
import com.codearena.modules.match.engine.dto.MatchTopicPayloads;
import com.codearena.modules.match.engine.event.MatchTopicMessage;
import com.codearena.modules.match.engine.port.EloSettlementPort;
import com.codearena.modules.match.engine.port.EloSettlementPort.EloSettlement;
import com.codearena.modules.match.engine.port.EloSettlementPort.PlayerEloChange;
import com.codearena.modules.match.engine.port.MatchSubmissionLedger;
import com.codearena.modules.match.engine.port.MatchSubmissionRecord;
import com.codearena.modules.match.engine.port.TurnBasedPort;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.PrivateRoomRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static com.codearena.modules.match.engine.EngineTestData.MATCH_ID;
import static com.codearena.modules.match.engine.EngineTestData.NOW;
import static com.codearena.modules.match.engine.EngineTestData.PLAYER_A;
import static com.codearena.modules.match.engine.EngineTestData.PLAYER_B;
import static com.codearena.modules.match.engine.EngineTestData.accepted;
import static com.codearena.modules.match.engine.EngineTestData.clockAt;
import static com.codearena.modules.match.engine.EngineTestData.inProgressMatch;
import static com.codearena.modules.match.engine.EngineTestData.readyMatch;
import static com.codearena.modules.match.engine.EngineTestData.turnBasedMatch;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MatchFinalizerTest {

    /** 10 minutes into a match started at NOW. */
    private static final Instant LATER = NOW.plusSeconds(600);

    @Mock
    private MatchRepository matchRepository;
    @Mock
    private PrivateRoomRepository privateRoomRepository;
    @Mock
    private MatchSubmissionLedger submissionLedger;
    @Mock
    private ObjectProvider<EloSettlementPort> eloProvider;
    @Mock
    private EloSettlementPort eloSettlement;
    @Mock
    private TurnBasedPort turnBased;
    @Mock
    private ApplicationEventPublisher eventPublisher;

    private MatchPresenceTracker presenceTracker;
    private MatchFinalizer finalizer;

    @BeforeEach
    void setUp() {
        presenceTracker = new MatchPresenceTracker(clockAt(NOW.minusSeconds(60)));
        finalizer = finalizerAt(LATER);
    }

    private MatchFinalizer finalizerAt(Instant now) {
        return new MatchFinalizer(matchRepository, privateRoomRepository, submissionLedger, presenceTracker,
                eloProvider, turnBased, eventPublisher, clockAt(now));
    }

    private MatchTopicMessage publishedMessage() {
        ArgumentCaptor<MatchTopicMessage> captor = ArgumentCaptor.forClass(MatchTopicMessage.class);
        verify(eventPublisher).publishEvent(captor.capture());
        return captor.getValue();
    }

    @Test
    void settleFinishesWithTheFirstAcceptedAndBroadcastsAfterCommit() {
        Match match = inProgressMatch(NOW);
        presenceTracker.heartbeat(MATCH_ID, PLAYER_A, LATER);
        presenceTracker.heartbeat(MATCH_ID, PLAYER_B, LATER);
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));
        when(submissionLedger.findByMatch(MATCH_ID)).thenReturn(
                List.of(accepted(10, PLAYER_B, LATER.minusSeconds(5), LATER.minusSeconds(2))));
        when(eloProvider.getIfAvailable()).thenReturn(null);

        MatchDecision decision = finalizer.settle(MATCH_ID);

        assertThat(decision).isEqualTo(MatchDecision.finish(MatchOutcome.PLAYER_B_WIN, MatchFinishReason.ACCEPTED_FIRST));
        assertThat(match.getStatus()).isEqualTo(MatchStatus.FINISHED);
        assertThat(match.getWinnerId()).isEqualTo(PLAYER_B);
        assertThat(match.getEndedAt()).isEqualTo(LATER);
        MatchTopicMessage message = publishedMessage();
        assertThat(message.type()).isEqualTo(MatchTopicPayloads.MATCH_FINISHED);
        assertThat(message.data()).isEqualTo(new MatchTopicPayloads.MatchFinished(MATCH_ID, MatchStatus.FINISHED,
                MatchOutcome.PLAYER_B_WIN, PLAYER_B, MatchFinishReason.ACCEPTED_FIRST, null));
        // Presence of a finished match is dropped.
        assertThat(presenceTracker.lastSeen(match, PLAYER_A)).isEqualTo(NOW);
    }

    @Test
    void settleKeepsARunningMatchUntouchedWhenNothingDecidesIt() {
        Match match = inProgressMatch(NOW);
        presenceTracker.heartbeat(MATCH_ID, PLAYER_A, LATER);
        presenceTracker.heartbeat(MATCH_ID, PLAYER_B, LATER);
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));
        when(submissionLedger.findByMatch(MATCH_ID)).thenReturn(List.of());

        assertThat(finalizer.settle(MATCH_ID)).isEqualTo(MatchDecision.keepPlaying());
        assertThat(match.getStatus()).isEqualTo(MatchStatus.IN_PROGRESS);
        verifyNoInteractions(eventPublisher);
    }

    @Test
    void settleForfeitsAPlayerSilentForMoreThanThreeMinutes() {
        Match match = inProgressMatch(NOW);
        presenceTracker.heartbeat(MATCH_ID, PLAYER_B, LATER);   // A was last seen at NOW (start)
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));
        when(submissionLedger.findByMatch(MATCH_ID)).thenReturn(List.of());
        when(eloProvider.getIfAvailable()).thenReturn(null);

        MatchDecision decision = finalizer.settle(MATCH_ID);

        assertThat(decision.outcome()).isEqualTo(MatchOutcome.FORFEIT_A);
        assertThat(decision.reason()).isEqualTo(MatchFinishReason.OPPONENT_DISCONNECTED);
        assertThat(match.getWinnerId()).isEqualTo(PLAYER_B);
    }

    @Test
    void settleIsANoOpOnACompletedOrMissingMatch() {
        Match finished = inProgressMatch(NOW);
        finished.finish(MatchOutcome.DRAW, LATER);
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(finished));
        when(matchRepository.findByIdForUpdate(99L)).thenReturn(Optional.empty());

        assertThat(finalizer.settle(MATCH_ID)).isEqualTo(MatchDecision.keepPlaying());
        assertThat(finalizer.settle(99L)).isEqualTo(MatchDecision.keepPlaying());
        verifyNoInteractions(submissionLedger, eventPublisher);
        assertThat(finished.getOutcome()).isEqualTo(MatchOutcome.DRAW);
    }

    @Test
    void rankedMatchAppliesEloInTheSameTransactionAndBroadcastsTheChanges() {
        Match match = inProgressMatch(NOW);
        EloSettlement changes = new EloSettlement(new PlayerEloChange(1350, 1363, 13), new PlayerEloChange(1280, 1267, -13));
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));
        when(eloProvider.getIfAvailable()).thenReturn(eloSettlement);
        when(eloSettlement.settle(match)).thenAnswer(invocation -> {
            // The port sees the match already FINISHED with its result.
            assertThat(match.getStatus()).isEqualTo(MatchStatus.FINISHED);
            match.setEloApplied(true);
            match.setPlayerAEloAfter(1363);
            match.setPlayerBEloAfter(1267);
            return changes;
        });

        FinishResponse response = finalizer.finishByAdmin(MATCH_ID, MatchOutcome.PLAYER_A_WIN, MatchFinishReason.FORFEIT);

        assertThat(response).isEqualTo(new FinishResponse(MATCH_ID, MatchStatus.FINISHED, MatchOutcome.PLAYER_A_WIN,
                PLAYER_A, true, 1363, 1267, 13, -13, LATER));
        MatchTopicPayloads.MatchFinished payload = (MatchTopicPayloads.MatchFinished) publishedMessage().data();
        assertThat(payload.eloChanges()).isEqualTo(changes);
    }

    @Test
    void unrankedMatchNeverAppliesElo() {
        Match match = inProgressMatch(NOW);
        ReflectionTestUtils.setField(match, "ranked", false);
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));

        FinishResponse response = finalizer.finishByAdmin(MATCH_ID, MatchOutcome.DRAW, MatchFinishReason.TIME_EXPIRED);

        assertThat(response.eloApplied()).isFalse();
        assertThat(response.playerAEloDelta()).isNull();
        verifyNoInteractions(eloProvider);
    }

    @Test
    void privateRoomOfAFinishedMatchIsMarkedFinished() {
        Match match = inProgressMatch(NOW);
        ReflectionTestUtils.setField(match, "privateRoomId", 7L);
        ReflectionTestUtils.setField(match, "ranked", false);
        PrivateRoom room = new PrivateRoom("A3B7K9", PLAYER_A, NOW);
        room.setStatus(PrivateRoomStatus.IN_PROGRESS);
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));
        when(privateRoomRepository.findById(7L)).thenReturn(Optional.of(room));

        finalizer.finishByAdmin(MATCH_ID, MatchOutcome.PLAYER_B_WIN, MatchFinishReason.FORFEIT);

        assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.FINISHED);
        assertThat(room.getLastActivityAt()).isEqualTo(LATER);
    }

    @Test
    void privateRoomOfACancelledMatchIsReleasedToo() {
        // A room must never stay IN_PROGRESS once its match is over: both players would stay "busy" forever.
        Match match = readyMatch(NOW);
        ReflectionTestUtils.setField(match, "privateRoomId", 7L);
        PrivateRoom room = new PrivateRoom("A3B7K9", PLAYER_A, NOW);
        room.setStatus(PrivateRoomStatus.IN_PROGRESS);
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));
        when(privateRoomRepository.findById(7L)).thenReturn(Optional.of(room));

        assertThat(finalizerAt(NOW.plusSeconds(15)).cancelExpiredReadyCheck(MATCH_ID)).isTrue();

        assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.FINISHED);
        assertThat(room.getLastActivityAt()).isEqualTo(NOW.plusSeconds(15));
    }

    @Test
    void privateRoomThatIsNotInProgressIsLeftAlone() {
        Match match = inProgressMatch(NOW);
        ReflectionTestUtils.setField(match, "privateRoomId", 7L);
        ReflectionTestUtils.setField(match, "ranked", false);
        PrivateRoom room = new PrivateRoom("A3B7K9", PLAYER_A, NOW.minusSeconds(60));
        room.setStatus(PrivateRoomStatus.CLOSED);
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));
        when(privateRoomRepository.findById(7L)).thenReturn(Optional.of(room));

        finalizer.finishByAdmin(MATCH_ID, MatchOutcome.DRAW, MatchFinishReason.TIME_EXPIRED);

        assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.CLOSED);
        assertThat(room.getLastActivityAt()).isEqualTo(NOW.minusSeconds(60));
    }

    @Test
    void adminFinishOfACompletedMatchIsBadRequestMatchAlreadyCompleted() {
        Match cancelled = readyMatch(NOW);
        cancelled.cancel(NOW.plusSeconds(15));
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(cancelled));

        assertThatThrownBy(() -> finalizer.finishByAdmin(MATCH_ID, MatchOutcome.DRAW, MatchFinishReason.FORFEIT))
                .isInstanceOfSatisfying(ApiException.class, ex -> {
                    assertThat(ex.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
                    assertThat(ex.getMessage()).isEqualTo("Match already completed");
                });
        verifyNoInteractions(eventPublisher);
    }

    @Test
    void adminFinishTwiceFinishesOnlyOnce() {
        Match match = inProgressMatch(NOW);
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));
        when(eloProvider.getIfAvailable()).thenReturn(null);

        finalizer.finishByAdmin(MATCH_ID, MatchOutcome.PLAYER_A_WIN, MatchFinishReason.FORFEIT);

        assertThatThrownBy(() -> finalizer.finishByAdmin(MATCH_ID, MatchOutcome.PLAYER_B_WIN, MatchFinishReason.FORFEIT))
                .isInstanceOf(ApiException.class)
                .hasMessage("Match already completed");
        assertThat(match.getOutcome()).isEqualTo(MatchOutcome.PLAYER_A_WIN);
        verify(eventPublisher).publishEvent(any(MatchTopicMessage.class));
    }

    @Test
    void adminFinishOfANotStartedMatchIsAConflict() {
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(readyMatch(NOW)));

        assertThatThrownBy(() -> finalizer.finishByAdmin(MATCH_ID, MatchOutcome.DRAW, MatchFinishReason.FORFEIT))
                .isInstanceOf(MatchConflictException.class)
                .hasMessage("Match has not started yet");
    }

    @Test
    void adminFinishOfAMissingMatchIsNotFound() {
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> finalizer.finishByAdmin(MATCH_ID, MatchOutcome.DRAW, MatchFinishReason.FORFEIT))
                .isInstanceOfSatisfying(ApiException.class,
                        ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void adminCannotFinishWithTheCancelledOutcome() {
        assertThatThrownBy(() -> finalizer.finishByAdmin(MATCH_ID, MatchOutcome.CANCELLED, MatchFinishReason.FORFEIT))
                .isInstanceOfSatisfying(ApiException.class,
                        ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        verifyNoInteractions(matchRepository);
    }

    @Test
    void expiredReadyCheckIsCancelledWithoutEloChange() {
        Match match = readyMatch(NOW);                         // deadline NOW + 15s
        match.markReady(PLAYER_A);
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));

        assertThat(finalizerAt(NOW.plusSeconds(15)).cancelExpiredReadyCheck(MATCH_ID)).isTrue();

        assertThat(match.getStatus()).isEqualTo(MatchStatus.CANCELLED);
        assertThat(match.getOutcome()).isEqualTo(MatchOutcome.CANCELLED);
        assertThat(match.isEloApplied()).isFalse();
        MatchTopicMessage message = publishedMessage();
        assertThat(message.type()).isEqualTo(MatchTopicPayloads.MATCH_CANCELLED);
        assertThat(message.data()).isEqualTo(new MatchTopicPayloads.MatchCancelled(MATCH_ID, MatchStatus.CANCELLED,
                MatchOutcome.CANCELLED, MatchCancelReason.READY_TIMEOUT));
        verifyNoInteractions(eloProvider);
    }

    @Test
    void readyCheckIsNotCancelledBeforeItsDeadlineNorOnceStarted() {
        Match ready = readyMatch(NOW);
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(ready));
        assertThat(finalizerAt(NOW.plusSeconds(14)).cancelExpiredReadyCheck(MATCH_ID)).isFalse();
        assertThat(ready.getStatus()).isEqualTo(MatchStatus.READY);

        Match started = inProgressMatch(NOW);
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(started));
        assertThat(finalizerAt(NOW.plusSeconds(60)).cancelExpiredReadyCheck(MATCH_ID)).isFalse();
        assertThat(started.getStatus()).isEqualTo(MatchStatus.IN_PROGRESS);

        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.empty());
        assertThat(finalizer.cancelExpiredReadyCheck(MATCH_ID)).isFalse();
        verifyNoInteractions(eventPublisher);
    }

    // ---------------------------------------------------------------------------------------------
    // Task #27: a TURN_BASED match is decided by the turn engine, under the same lock
    // ---------------------------------------------------------------------------------------------

    @Test
    void turnBasedMatchIsDecidedByTheTurnEngineAndFinishedHere() {
        Match match = turnBasedMatch(NOW);
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));
        List<MatchSubmissionRecord> submissions = List.of(accepted(10, PLAYER_B, LATER.minusSeconds(5), LATER));
        when(submissionLedger.findByMatch(MATCH_ID)).thenReturn(submissions);
        MatchDecision win = MatchDecision.finish(MatchOutcome.PLAYER_B_WIN, MatchFinishReason.ACCEPTED_FIRST);
        when(turnBased.advance(eq(match), eq(submissions), any(), any(), eq(LATER))).thenReturn(win);
        when(privateRoomRepository.findById(7L)).thenReturn(Optional.empty());

        assertThat(finalizer.settle(MATCH_ID)).isEqualTo(win);

        assertThat(match.getStatus()).isEqualTo(MatchStatus.FINISHED);
        assertThat(match.getWinnerId()).isEqualTo(PLAYER_B);
        verify(turnBased).closeOpenTurn(match, LATER);
        assertThat(publishedMessage().data()).isEqualTo(new MatchTopicPayloads.MatchFinished(MATCH_ID,
                MatchStatus.FINISHED, MatchOutcome.PLAYER_B_WIN, PLAYER_B, MatchFinishReason.ACCEPTED_FIRST, null));
    }

    @Test
    void turnChangeKeepsTheMatchRunning() {
        Match match = turnBasedMatch(NOW);
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));
        when(submissionLedger.findByMatch(MATCH_ID)).thenReturn(List.of());
        when(turnBased.advance(eq(match), eq(List.of()), any(), any(), eq(LATER))).thenReturn(MatchDecision.nextTurn());

        assertThat(finalizer.settle(MATCH_ID)).isEqualTo(MatchDecision.nextTurn());

        assertThat(match.getStatus()).isEqualTo(MatchStatus.IN_PROGRESS);
        verify(turnBased, never()).closeOpenTurn(any(), any());
        verifyNoInteractions(eventPublisher, privateRoomRepository);
    }

    @Test
    void turnBasedMatchIsNeverJudgedByTheOneVersusOneClock() {
        // Past the nominal serverEndTime (NOW + 3600s): only the turn engine may end a TURN_BASED match.
        Match match = turnBasedMatch(NOW);
        Instant pastNominalEnd = NOW.plusSeconds(3700);
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));
        when(submissionLedger.findByMatch(MATCH_ID)).thenReturn(List.of());
        when(turnBased.advance(eq(match), eq(List.of()), any(), any(), eq(pastNominalEnd)))
                .thenReturn(MatchDecision.keepPlaying());

        assertThat(finalizerAt(pastNominalEnd).settle(MATCH_ID)).isEqualTo(MatchDecision.keepPlaying());
        assertThat(match.getStatus()).isEqualTo(MatchStatus.IN_PROGRESS);
    }

    @Test
    void adminFinishOfATurnBasedMatchClosesItsOpenTurn() {
        Match match = turnBasedMatch(NOW);
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));
        when(privateRoomRepository.findById(7L)).thenReturn(Optional.empty());

        finalizer.finishByAdmin(MATCH_ID, MatchOutcome.DRAW, MatchFinishReason.FORFEIT);

        verify(turnBased).closeOpenTurn(match, LATER);
        assertThat(match.getStatus()).isEqualTo(MatchStatus.FINISHED);
    }

    @Test
    void oneVersusOneMatchesNeverTouchTheTurnEngine() {
        Match match = inProgressMatch(NOW);
        presenceTracker.heartbeat(MATCH_ID, PLAYER_A, LATER);
        presenceTracker.heartbeat(MATCH_ID, PLAYER_B, LATER);
        when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));
        when(submissionLedger.findByMatch(MATCH_ID)).thenReturn(
                List.of(accepted(10, PLAYER_A, LATER.minusSeconds(5), LATER.minusSeconds(2))));
        when(eloProvider.getIfAvailable()).thenReturn(null);

        finalizer.settle(MATCH_ID);

        assertThat(match.getStatus()).isEqualTo(MatchStatus.FINISHED);
        verifyNoInteractions(turnBased);
    }
}
