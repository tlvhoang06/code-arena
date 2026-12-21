package com.codearena.modules.match.engine;

import com.codearena.modules.match.engine.dto.MatchTopicPayloads;
import com.codearena.modules.match.engine.event.MatchTopicMessage;
import com.codearena.modules.match.engine.port.MatchSubmissionLedger;
import com.codearena.modules.match.engine.port.TurnBasedPort;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.repository.MatchRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.CannotAcquireLockException;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static com.codearena.modules.match.engine.EngineTestData.MATCH_ID;
import static com.codearena.modules.match.engine.EngineTestData.NOW;
import static com.codearena.modules.match.engine.EngineTestData.PLAYER_A;
import static com.codearena.modules.match.engine.EngineTestData.PLAYER_B;
import static com.codearena.modules.match.engine.EngineTestData.accepted;
import static com.codearena.modules.match.engine.EngineTestData.clockAt;
import static com.codearena.modules.match.engine.EngineTestData.directRetry;
import static com.codearena.modules.match.engine.EngineTestData.inProgressMatch;
import static com.codearena.modules.match.engine.EngineTestData.turnBasedMatch;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MatchLifecycleSchedulerTest {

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

    private MatchPresenceTracker presenceTracker;

    @BeforeEach
    void setUp() {
        presenceTracker = new MatchPresenceTracker(clockAt(NOW.minusSeconds(60)));
    }

    private MatchLifecycleScheduler schedulerAt(Instant now) {
        return new MatchLifecycleScheduler(matchRepository, submissionLedger, matchFinalizer, directRetry(),
                presenceTracker, turnBased, eventPublisher, clockAt(now));
    }

    @Test
    void cancelsEveryExpiredReadyCheckAndSurvivesAFailingOne() {
        Instant now = NOW.plusSeconds(20);
        when(matchRepository.findExpiredReadyCheckIds(now)).thenReturn(List.of(41L, 42L, 43L));
        when(matchFinalizer.cancelExpiredReadyCheck(41L)).thenThrow(new IllegalStateException("db down"));
        when(matchFinalizer.cancelExpiredReadyCheck(42L)).thenReturn(true);
        when(matchFinalizer.cancelExpiredReadyCheck(43L)).thenReturn(false);   // raced: already started

        assertThat(schedulerAt(now).cancelExpiredReadyChecks()).isEqualTo(1);
    }

    @Test
    void nothingRunningMeansNoSubmissionQuery() {
        when(matchRepository.findByStatusOrderByIdAsc(MatchStatus.IN_PROGRESS)).thenReturn(List.of());

        assertThat(schedulerAt(NOW).settleRunningMatches()).isZero();
        verifyNoInteractions(submissionLedger, matchFinalizer);
    }

    @Test
    void finishesOnlyTheMatchesThatAreDecided() {
        Instant now = NOW.plusSeconds(600);
        Match decided = inProgressMatch(NOW);
        Match running = inProgressMatch(NOW);
        running.setId(43L);
        for (Match match : List.of(decided, running)) {
            presenceTracker.heartbeat(match.getId(), PLAYER_A, now);
            presenceTracker.heartbeat(match.getId(), PLAYER_B, now);
        }
        when(matchRepository.findByStatusOrderByIdAsc(MatchStatus.IN_PROGRESS)).thenReturn(List.of(decided, running));
        when(submissionLedger.findByMatches(List.of(MATCH_ID, 43L))).thenReturn(Map.of(
                MATCH_ID, List.of(accepted(10, PLAYER_A, now.minusSeconds(10), now.minusSeconds(8)))));
        when(matchFinalizer.settle(MATCH_ID))
                .thenReturn(MatchDecision.finish(MatchOutcome.PLAYER_A_WIN, MatchFinishReason.ACCEPTED_FIRST));

        assertThat(schedulerAt(now).settleRunningMatches()).isEqualTo(1);

        verify(matchFinalizer, never()).settle(43L);
        verifyNoInteractions(eventPublisher);
    }

    @Test
    void timeOverIsDetectedWithoutAnySubmission() {
        Match match = inProgressMatch(NOW);
        Instant end = NOW.plusSeconds(1800);
        presenceTracker.heartbeat(MATCH_ID, PLAYER_A, end);
        presenceTracker.heartbeat(MATCH_ID, PLAYER_B, end);
        when(matchRepository.findByStatusOrderByIdAsc(MatchStatus.IN_PROGRESS)).thenReturn(List.of(match));
        when(submissionLedger.findByMatches(List.of(MATCH_ID))).thenReturn(Map.of());
        when(matchFinalizer.settle(MATCH_ID))
                .thenReturn(MatchDecision.finish(MatchOutcome.DRAW, MatchFinishReason.TIME_EXPIRED));

        assertThat(schedulerAt(end).settleRunningMatches()).isEqualTo(1);
    }

    @Test
    void announcesASilentPlayerOnceAndKeepsGoingWhenSettlingFails() {
        Match match = inProgressMatch(NOW);
        Instant now = NOW.plusSeconds(200);                     // A silent since NOW (> 3 min) → forfeit
        presenceTracker.heartbeat(MATCH_ID, PLAYER_B, now);
        when(matchRepository.findByStatusOrderByIdAsc(MatchStatus.IN_PROGRESS)).thenReturn(List.of(match));
        when(submissionLedger.findByMatches(List.of(MATCH_ID))).thenReturn(Map.of());
        when(matchFinalizer.settle(anyLong())).thenThrow(new IllegalStateException("lock timeout"));
        MatchLifecycleScheduler scheduler = schedulerAt(now);

        assertThatCode(scheduler::settleRunningMatches).doesNotThrowAnyException();
        scheduler.settleRunningMatches();

        ArgumentCaptor<MatchTopicMessage> captor = ArgumentCaptor.forClass(MatchTopicMessage.class);
        verify(eventPublisher).publishEvent(captor.capture());
        assertThat(captor.getValue().type()).isEqualTo(MatchTopicPayloads.OPPONENT_DISCONNECTED);
        assertThat(captor.getValue().data())
                .isEqualTo(new MatchTopicPayloads.OpponentDisconnected(MATCH_ID, PLAYER_A, NOW));
    }

    @Test
    void settlementIsRetriedOnATemporaryDatabaseFailureOnly() {
        Match match = inProgressMatch(NOW);
        Instant end = NOW.plusSeconds(1800);                    // time over, nothing pending → finish
        presenceTracker.heartbeat(MATCH_ID, PLAYER_A, end);
        presenceTracker.heartbeat(MATCH_ID, PLAYER_B, end);
        when(matchRepository.findByStatusOrderByIdAsc(MatchStatus.IN_PROGRESS)).thenReturn(List.of(match));
        when(submissionLedger.findByMatches(List.of(MATCH_ID))).thenReturn(Map.of());
        when(matchFinalizer.settle(MATCH_ID))
                .thenThrow(new CannotAcquireLockException("could not serialize access"))
                .thenReturn(MatchDecision.finish(MatchOutcome.DRAW, MatchFinishReason.TIME_EXPIRED));

        assertThat(schedulerAt(end).settleRunningMatches()).isEqualTo(1);
        verify(matchFinalizer, times(2)).settle(MATCH_ID);
    }

    @Test
    void sweepNeverThrows() {
        when(matchRepository.findExpiredReadyCheckIds(NOW)).thenThrow(new IllegalStateException("db down"));
        when(matchRepository.findByStatusOrderByIdAsc(MatchStatus.IN_PROGRESS))
                .thenThrow(new IllegalStateException("db down"));

        assertThatCode(schedulerAt(NOW)::sweep).doesNotThrowAnyException();
    }

    // ---------------------------------------------------------------------------------------------
    // Task #27: TURN_BASED matches are previewed by the turn engine
    // ---------------------------------------------------------------------------------------------

    @Test
    void turnBasedMatchIsLockedOnlyWhenItsTurnMustChange() {
        Instant now = NOW.plusSeconds(600);
        Match changing = turnBasedMatch(NOW);
        Match quiet = turnBasedMatch(NOW);
        quiet.setId(43L);
        when(matchRepository.findByStatusOrderByIdAsc(MatchStatus.IN_PROGRESS)).thenReturn(List.of(changing, quiet));
        when(submissionLedger.findByMatches(List.of(MATCH_ID, 43L))).thenReturn(Map.of());
        when(turnBased.preview(eq(changing), eq(List.of()), any(), any(), eq(now))).thenReturn(MatchDecision.nextTurn());
        when(turnBased.preview(eq(quiet), eq(List.of()), any(), any(), eq(now))).thenReturn(MatchDecision.waitForJudge());
        when(matchFinalizer.settle(MATCH_ID)).thenReturn(MatchDecision.nextTurn());

        // A turn change is not a finished match.
        assertThat(schedulerAt(now).settleRunningMatches()).isZero();

        verify(matchFinalizer).settle(MATCH_ID);
        verify(matchFinalizer, never()).settle(43L);
    }

    @Test
    void turnBasedMatchDecidedByTheTurnEngineIsCountedAsFinished() {
        Instant now = NOW.plusSeconds(600);
        Match match = turnBasedMatch(NOW);
        MatchDecision draw = MatchDecision.finish(MatchOutcome.DRAW, MatchFinishReason.BOTH_SKIPPED);
        when(matchRepository.findByStatusOrderByIdAsc(MatchStatus.IN_PROGRESS)).thenReturn(List.of(match));
        when(submissionLedger.findByMatches(List.of(MATCH_ID))).thenReturn(Map.of());
        when(turnBased.preview(eq(match), eq(List.of()), any(), any(), eq(now))).thenReturn(draw);
        when(matchFinalizer.settle(MATCH_ID)).thenReturn(draw);

        assertThat(schedulerAt(now).settleRunningMatches()).isEqualTo(1);
    }
}
