package com.codearena.modules.match.engine;

import com.codearena.common.api.ApiException;
import com.codearena.modules.match.engine.dto.MatchTopicPayloads;
import com.codearena.modules.match.engine.event.MatchTopicMessage;
import com.codearena.modules.match.engine.port.MatchSubmissionLedger;
import com.codearena.modules.match.engine.port.MatchSubmissionRecord.JudgeState;
import com.codearena.modules.match.engine.port.TurnBasedPort;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.repository.MatchRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.CannotAcquireLockException;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static com.codearena.modules.match.engine.EngineTestData.MATCH_ID;
import static com.codearena.modules.match.engine.EngineTestData.NOW;
import static com.codearena.modules.match.engine.EngineTestData.OUTSIDER;
import static com.codearena.modules.match.engine.EngineTestData.PLAYER_A;
import static com.codearena.modules.match.engine.EngineTestData.PLAYER_B;
import static com.codearena.modules.match.engine.EngineTestData.PROBLEM_ID;
import static com.codearena.modules.match.engine.EngineTestData.clockAt;
import static com.codearena.modules.match.engine.EngineTestData.directRetry;
import static com.codearena.modules.match.engine.EngineTestData.inProgressMatch;
import static com.codearena.modules.match.engine.EngineTestData.pending;
import static com.codearena.modules.match.engine.EngineTestData.readyMatch;
import static com.codearena.modules.match.engine.EngineTestData.rejected;
import static com.codearena.modules.match.engine.EngineTestData.turnBasedMatch;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MatchSubmissionHandlerTest {

    @Mock
    private MatchRepository matchRepository;
    @Mock
    private MatchSubmissionLedger submissionLedger;
    @Mock
    private MatchFinalizer matchFinalizer;
    @Mock
    private TurnBasedPort turnBased;
    @Mock
    private ApplicationEventPublisher eventPublisher;

    private MatchSubmissionHandler handlerAt(Instant now) {
        return new MatchSubmissionHandler(matchRepository, submissionLedger, matchFinalizer, directRetry(),
                turnBased, eventPublisher, clockAt(now));
    }

    @Test
    void playerOfARunningMatchMaySubmitItsProblem() {
        when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(inProgressMatch(NOW)));

        assertThat(handlerAt(NOW.plusSeconds(60)).requireSubmittableProblem(MATCH_ID, PLAYER_A)).isEqualTo(PROBLEM_ID);
    }

    @Test
    void submittingAfterTheEndIsAConflict() {
        when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(inProgressMatch(NOW)));

        assertThatThrownBy(() -> handlerAt(NOW.plusSeconds(1800)).requireSubmittableProblem(MATCH_ID, PLAYER_A))
                .isInstanceOf(MatchConflictException.class)
                .hasMessage("Match time is over");
    }

    @Test
    void submittingBeforeTheStartIsAConflict() {
        when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(readyMatch(NOW)));

        assertThatThrownBy(() -> handlerAt(NOW).requireSubmittableProblem(MATCH_ID, PLAYER_A))
                .isInstanceOfSatisfying(ApiException.class, ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void outsiderIsForbiddenAndUnknownMatchIsNotFound() {
        when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(inProgressMatch(NOW)));
        when(matchRepository.findById(99L)).thenReturn(Optional.empty());
        MatchSubmissionHandler handler = handlerAt(NOW);

        assertThatThrownBy(() -> handler.requireSubmittableProblem(MATCH_ID, OUTSIDER))
                .isInstanceOfSatisfying(ApiException.class, ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
        assertThatThrownBy(() -> handler.requireSubmittableProblem(99L, PLAYER_A))
                .isInstanceOfSatisfying(ApiException.class, ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void newSubmissionIsAnnouncedWithTheSubmitterCountOnly() {
        when(submissionLedger.findByMatch(MATCH_ID)).thenReturn(List.of(
                rejected(10, PLAYER_B, NOW.plusSeconds(10), NOW.plusSeconds(12)),
                pending(11, PLAYER_A, NOW.plusSeconds(20), JudgeState.QUEUED),
                pending(12, PLAYER_B, NOW.plusSeconds(30), JudgeState.QUEUED)));

        handlerAt(NOW).onSubmissionCreated(MATCH_ID, PLAYER_B);

        ArgumentCaptor<MatchTopicMessage> captor = ArgumentCaptor.forClass(MatchTopicMessage.class);
        verify(eventPublisher).publishEvent(captor.capture());
        assertThat(captor.getValue().type()).isEqualTo(MatchTopicPayloads.OPPONENT_SUBMITTED);
        assertThat(captor.getValue().data()).isEqualTo(new MatchTopicPayloads.OpponentSubmitted(MATCH_ID, PLAYER_B, 2));
    }

    @Test
    void callbacksNeverThrowBackIntoTheSubmissionModule() {
        when(submissionLedger.findByMatch(MATCH_ID)).thenThrow(new IllegalStateException("db down"));
        when(matchFinalizer.settle(MATCH_ID)).thenThrow(new IllegalStateException("lock timeout"));
        MatchSubmissionHandler handler = handlerAt(NOW);

        assertThatCode(() -> handler.onSubmissionCreated(MATCH_ID, PLAYER_A)).doesNotThrowAnyException();
        assertThatCode(() -> handler.onSubmissionJudged(MATCH_ID)).doesNotThrowAnyException();
        verifyNoInteractions(eventPublisher);
    }

    @Test
    void verdictTriggersASettlement() {
        when(matchFinalizer.settle(MATCH_ID)).thenReturn(MatchDecision.keepPlaying());

        handlerAt(NOW).onSubmissionJudged(MATCH_ID);

        verify(matchFinalizer).settle(MATCH_ID);
    }

    @Test
    void verdictSettlementIsRetriedAfterADeadlock() {
        when(matchFinalizer.settle(MATCH_ID))
                .thenThrow(new CannotAcquireLockException("deadlock detected"))
                .thenReturn(MatchDecision.keepPlaying());

        handlerAt(NOW).onSubmissionJudged(MATCH_ID);

        verify(matchFinalizer, times(2)).settle(MATCH_ID);
    }

    @Test
    void submittableCheckDoesNotLeakAMatchWithoutProblem() {
        Match started = inProgressMatch(NOW);
        started.setProblemId(null);
        when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(started));

        assertThatThrownBy(() -> handlerAt(NOW).requireSubmittableProblem(MATCH_ID, PLAYER_A))
                .isInstanceOf(MatchConflictException.class);
    }

    // ---------------------------------------------------------------------------------------------
    // Task #27: turn order of TURN_BASED matches
    // ---------------------------------------------------------------------------------------------

    @Test
    void turnBasedSubmissionMustPassTheTurnCheck() {
        Match match = turnBasedMatch(NOW);
        when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(match));
        Instant now = NOW.plusSeconds(60);

        assertThat(handlerAt(now).requireSubmittableProblem(MATCH_ID, PLAYER_A)).isEqualTo(PROBLEM_ID);

        verify(turnBased).requireTurnOf(match, PLAYER_A, now);
    }

    @Test
    void wrongTurnIsAConflictFromTheTurnEngine() {
        Match match = turnBasedMatch(NOW);
        when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(match));
        Instant now = NOW.plusSeconds(60);
        doThrow(new MatchConflictException("It is not your turn")).when(turnBased).requireTurnOf(match, PLAYER_B, now);

        assertThatThrownBy(() -> handlerAt(now).requireSubmittableProblem(MATCH_ID, PLAYER_B))
                .isInstanceOf(MatchConflictException.class)
                .hasMessage("It is not your turn");
    }

    @Test
    void theNominalEndDoesNotCloseATurnBasedMatch() {
        // The last turn may end a little after started_at + 60' (judge waits): the turn deadline governs.
        Match match = turnBasedMatch(NOW);
        when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(match));

        assertThat(handlerAt(NOW.plusSeconds(3650)).requireSubmittableProblem(MATCH_ID, PLAYER_A)).isEqualTo(PROBLEM_ID);
    }

    @Test
    void oneVersusOneSubmissionsSkipTheTurnCheck() {
        when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(inProgressMatch(NOW)));

        handlerAt(NOW.plusSeconds(60)).requireSubmittableProblem(MATCH_ID, PLAYER_A);

        verifyNoInteractions(turnBased);
    }
}
