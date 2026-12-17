package com.codearena.modules.match.engine;

import com.codearena.common.api.ApiException;
import com.codearena.modules.match.engine.dto.HeartbeatResponse;
import com.codearena.modules.match.engine.dto.MatchDetailResponse;
import com.codearena.modules.match.engine.dto.MatchPlayerView;
import com.codearena.modules.match.engine.dto.MatchTopicPayloads;
import com.codearena.modules.match.engine.dto.ReadyResponse;
import com.codearena.modules.match.engine.dto.TabAction;
import com.codearena.modules.match.engine.dto.TabLeaveResponse;
import com.codearena.modules.match.engine.event.MatchTopicMessage;
import com.codearena.modules.match.engine.port.EloSettlementPort;
import com.codearena.modules.match.engine.port.MatchSubmissionLedger;
import com.codearena.modules.match.engine.port.TurnBasedPort;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.queue.port.PlayerDirectory;
import com.codearena.modules.match.queue.port.PlayerSnapshot;
import com.codearena.modules.match.queue.port.ProblemSelectorPort;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.PrivateRoomRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static com.codearena.modules.match.engine.EngineTestData.MATCH_ID;
import static com.codearena.modules.match.engine.EngineTestData.NOW;
import static com.codearena.modules.match.engine.EngineTestData.OUTSIDER;
import static com.codearena.modules.match.engine.EngineTestData.PLAYER_A;
import static com.codearena.modules.match.engine.EngineTestData.PLAYER_B;
import static com.codearena.modules.match.engine.EngineTestData.PROBLEM_ID;
import static com.codearena.modules.match.engine.EngineTestData.clockAt;
import static com.codearena.modules.match.engine.EngineTestData.inProgressMatch;
import static com.codearena.modules.match.engine.EngineTestData.readyMatch;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MatchLifecycleServiceTest {

    @Mock
    private MatchRepository matchRepository;
    @Mock
    private PlayerDirectory playerDirectory;
    @Mock
    private ProblemSelectorPort problemSelector;
    @Mock
    private PrivateRoomRepository privateRoomRepository;
    @Mock
    private MatchSubmissionLedger submissionLedger;
    @Mock
    private ObjectProvider<EloSettlementPort> eloProvider;
    @Mock
    private TurnBasedPort turnBased;
    @Mock
    private ApplicationEventPublisher eventPublisher;

    private MatchPresenceTracker presenceTracker;

    @BeforeEach
    void setUp() {
        presenceTracker = new MatchPresenceTracker(clockAt(NOW.minusSeconds(60)));
    }

    private MatchLifecycleService serviceAt(Instant now) {
        MatchFinalizer finalizer = new MatchFinalizer(matchRepository, privateRoomRepository, submissionLedger,
                presenceTracker, eloProvider, turnBased, eventPublisher, clockAt(now));
        return new MatchLifecycleService(matchRepository, playerDirectory, problemSelector, finalizer,
                presenceTracker, eventPublisher, clockAt(now));
    }

    private List<MatchTopicMessage> publishedMessages(int count) {
        ArgumentCaptor<MatchTopicMessage> captor = ArgumentCaptor.forClass(MatchTopicMessage.class);
        verify(eventPublisher, times(count)).publishEvent(captor.capture());
        return captor.getAllValues();
    }

    private static void assertApiError(Throwable thrown, HttpStatus status) {
        assertThat(thrown).isInstanceOfSatisfying(ApiException.class, ex -> assertThat(ex.getStatus()).isEqualTo(status));
    }

    @Nested
    class GetMatch {

        @Test
        void playerSeesBothSidesAndTheProblemOnceStarted() {
            Match match = inProgressMatch(NOW);
            when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(match));
            when(playerDirectory.findPlayers(List.of(PLAYER_A, PLAYER_B))).thenReturn(Map.of(
                    PLAYER_A, new PlayerSnapshot(PLAYER_A, "Coder A", 1360),
                    PLAYER_B, new PlayerSnapshot(PLAYER_B, "Coder B", 1280)));

            MatchDetailResponse response = serviceAt(NOW).getMatch(MATCH_ID, PLAYER_B, false);

            assertThat(response.status()).isEqualTo(MatchStatus.IN_PROGRESS);
            assertThat(response.mode()).isEqualTo(MatchMode.SOLO_RANKED);
            assertThat(response.isRanked()).isTrue();
            assertThat(response.problemId()).isEqualTo(PROBLEM_ID);
            assertThat(response.playerA()).isEqualTo(new MatchPlayerView(PLAYER_A, "Coder A", 1360, 1350, true));
            assertThat(response.playerB()).isEqualTo(new MatchPlayerView(PLAYER_B, "Coder B", 1280, 1280, true));
            assertThat(response.startedAt()).isEqualTo(NOW);
            assertThat(response.readyDeadlineAt()).isNull();
            assertThat(response.durationSeconds()).isEqualTo(1800);
        }

        @Test
        void problemIsHiddenDuringTheReadyCheck() {
            when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(readyMatch(NOW)));
            when(playerDirectory.findPlayers(List.of(PLAYER_A, PLAYER_B))).thenReturn(Map.of());

            MatchDetailResponse response = serviceAt(NOW).getMatch(MATCH_ID, PLAYER_A, false);

            assertThat(response.problemId()).isNull();
            assertThat(response.readyDeadlineAt()).isEqualTo(NOW.plusSeconds(15));
            // Unknown user in the directory: falls back to the ELO snapshot of the match.
            assertThat(response.playerA()).isEqualTo(new MatchPlayerView(PLAYER_A, null, 1350, 1350, false));
        }

        @Test
        void adminMayReadAnyMatch() {
            when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(readyMatch(NOW)));
            when(playerDirectory.findPlayers(List.of(PLAYER_A, PLAYER_B))).thenReturn(Map.of());

            assertThat(serviceAt(NOW).getMatch(MATCH_ID, OUTSIDER, true).id()).isEqualTo(MATCH_ID);
        }

        @Test
        void outsiderIsForbiddenAndUnknownMatchIsNotFound() {
            when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(readyMatch(NOW)));
            when(matchRepository.findById(99L)).thenReturn(Optional.empty());
            MatchLifecycleService service = serviceAt(NOW);

            assertApiError(catchThrowable(() -> service.getMatch(MATCH_ID, OUTSIDER, false)), HttpStatus.FORBIDDEN);
            assertApiError(catchThrowable(() -> service.getMatch(99L, PLAYER_A, false)), HttpStatus.NOT_FOUND);
        }
    }

    @Nested
    class Ready {

        @Test
        void firstPlayerReadyOnlyAnnouncesIt() {
            Match match = readyMatch(NOW);
            when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));

            ReadyResponse response = serviceAt(NOW.plusSeconds(3)).ready(MATCH_ID, PLAYER_A);

            assertThat(response).isEqualTo(new ReadyResponse(MATCH_ID, PLAYER_A, true, false, NOW.plusSeconds(15)));
            assertThat(match.getStatus()).isEqualTo(MatchStatus.READY);
            MatchTopicMessage message = publishedMessages(1).get(0);
            assertThat(message.type()).isEqualTo(MatchTopicPayloads.PLAYER_READY);
            assertThat(message.data()).isEqualTo(new MatchTopicPayloads.PlayerReady(MATCH_ID, PLAYER_A, true, false));
        }

        @Test
        void secondPlayerReadyStartsTheMatchWithTheServerClock() {
            Match match = readyMatch(NOW);
            match.markReady(PLAYER_A);
            when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));
            Instant readyAt = NOW.plusSeconds(8);

            ReadyResponse response = serviceAt(readyAt).ready(MATCH_ID, PLAYER_B);

            assertThat(response.bothReady()).isTrue();
            assertThat(match.getStatus()).isEqualTo(MatchStatus.IN_PROGRESS);
            assertThat(match.getStartedAt()).isEqualTo(readyAt);
            List<MatchTopicMessage> messages = publishedMessages(2);
            assertThat(messages).extracting(MatchTopicMessage::type)
                    .containsExactly(MatchTopicPayloads.PLAYER_READY, MatchTopicPayloads.MATCH_STARTED);
            assertThat(messages.get(1).data()).isEqualTo(new MatchTopicPayloads.MatchStarted(
                    MATCH_ID, PROBLEM_ID, MatchMode.SOLO_RANKED, readyAt, readyAt.plusSeconds(1800), 1800));
            verifyNoInteractions(problemSelector);
        }

        @Test
        void problemIsChosenAtStartWhenTheQueueHadNone() {
            Match match = readyMatch(NOW, null);
            match.markReady(PLAYER_A);
            when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));
            when(problemSelector.selectProblem(PLAYER_A, 1350, PLAYER_B, 1280)).thenReturn(Optional.of(9L));

            serviceAt(NOW.plusSeconds(5)).ready(MATCH_ID, PLAYER_B);

            assertThat(match.getStatus()).isEqualTo(MatchStatus.IN_PROGRESS);
            assertThat(match.getProblemId()).isEqualTo(9L);
        }

        @Test
        void noProblemAvailableCancelsTheMatchInsteadOfStartingIt() {
            Match match = readyMatch(NOW, null);
            match.markReady(PLAYER_A);
            when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(match));
            when(problemSelector.selectProblem(anyLong(), anyInt(), anyLong(), anyInt())).thenReturn(Optional.empty());

            ReadyResponse response = serviceAt(NOW.plusSeconds(5)).ready(MATCH_ID, PLAYER_B);

            assertThat(response.bothReady()).isTrue();
            assertThat(match.getStatus()).isEqualTo(MatchStatus.CANCELLED);
            assertThat(match.getOutcome()).isEqualTo(MatchOutcome.CANCELLED);
            assertThat(match.getStartedAt()).isNull();
            assertThat(publishedMessages(2).get(1).data()).isEqualTo(new MatchTopicPayloads.MatchCancelled(
                    MATCH_ID, MatchStatus.CANCELLED, MatchOutcome.CANCELLED, MatchCancelReason.NO_PROBLEM_AVAILABLE));
        }

        @Test
        void readyAfterTheDeadlineIsAConflict() {
            when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(readyMatch(NOW)));

            assertThatThrownBy(() -> serviceAt(NOW.plusSeconds(15)).ready(MATCH_ID, PLAYER_A))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage("Ready check has expired");
            verifyNoInteractions(eventPublisher);
        }

        @Test
        void readyOnAStartedMatchOrTwiceIsAConflict() {
            when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(inProgressMatch(NOW)));
            assertThatThrownBy(() -> serviceAt(NOW).ready(MATCH_ID, PLAYER_A))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage("Match is not in Ready Check");

            Match ready = readyMatch(NOW);
            ready.markReady(PLAYER_A);
            when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(ready));
            assertThatThrownBy(() -> serviceAt(NOW).ready(MATCH_ID, PLAYER_A))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage("Player is already ready");
        }

        @Test
        void outsiderAndUnknownMatchAreRejected() {
            when(matchRepository.findByIdForUpdate(MATCH_ID)).thenReturn(Optional.of(readyMatch(NOW)));
            when(matchRepository.findByIdForUpdate(99L)).thenReturn(Optional.empty());
            MatchLifecycleService service = serviceAt(NOW);

            assertApiError(catchThrowable(() -> service.ready(MATCH_ID, OUTSIDER)), HttpStatus.FORBIDDEN);
            assertApiError(catchThrowable(() -> service.ready(99L, PLAYER_A)), HttpStatus.NOT_FOUND);
        }
    }

    @Nested
    class Presence {

        @Test
        void heartbeatRecordsTheServerTime() {
            Match match = inProgressMatch(NOW);
            when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(match));
            Instant beat = NOW.plusSeconds(200);

            HeartbeatResponse response = serviceAt(beat).heartbeat(MATCH_ID, PLAYER_A);

            assertThat(response).isEqualTo(new HeartbeatResponse(MATCH_ID, PLAYER_A, beat));
            assertThat(presenceTracker.lastSeen(match, PLAYER_A)).isEqualTo(beat);
        }

        @Test
        void heartbeatOutsideARunningMatchIsAConflict() {
            when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(readyMatch(NOW)));

            assertThatThrownBy(() -> serviceAt(NOW).heartbeat(MATCH_ID, PLAYER_A))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage("Match is not in progress");
        }

        @Test
        void heartbeatOfAnOutsiderIsForbidden() {
            when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(inProgressMatch(NOW)));

            assertApiError(catchThrowable(() -> serviceAt(NOW).heartbeat(MATCH_ID, OUTSIDER)), HttpStatus.FORBIDDEN);
        }

        @Test
        void tabLeaveWarnsWithTheThirtySecondDeadlineAndReturnClearsIt() {
            Match match = inProgressMatch(NOW);
            when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(match));
            Instant leftAt = NOW.plusSeconds(300);
            presenceTracker.heartbeat(MATCH_ID, PLAYER_B, leftAt);

            TabLeaveResponse left = serviceAt(leftAt).tabLeave(MATCH_ID, PLAYER_B, TabAction.LEAVE);

            assertThat(left).isEqualTo(new TabLeaveResponse(MATCH_ID, PLAYER_B, TabAction.LEAVE, leftAt));
            assertThat(presenceTracker.forfeitDeadline(match, PLAYER_B))
                    .isEqualTo(new ForfeitDeadline(leftAt.plusSeconds(30), MatchFinishReason.OPPONENT_TAB_LEAVE));
            MatchTopicMessage warning = publishedMessages(1).get(0);
            assertThat(warning.type()).isEqualTo(MatchTopicPayloads.TAB_LEAVE_WARNING);
            assertThat(warning.data())
                    .isEqualTo(new MatchTopicPayloads.TabLeaveWarning(MATCH_ID, PLAYER_B, leftAt.plusSeconds(30)));

            serviceAt(leftAt.plusSeconds(10)).tabLeave(MATCH_ID, PLAYER_B, TabAction.RETURN);

            assertThat(presenceTracker.forfeitDeadline(match, PLAYER_B).reason())
                    .isEqualTo(MatchFinishReason.OPPONENT_DISCONNECTED);
        }

        @Test
        void tabLeaveOnAFinishedMatchIsAConflict() {
            Match match = inProgressMatch(NOW);
            match.finish(MatchOutcome.DRAW, NOW.plusSeconds(1800));
            when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(match));

            assertThatThrownBy(() -> serviceAt(NOW).tabLeave(MATCH_ID, PLAYER_A, TabAction.LEAVE))
                    .isInstanceOf(MatchConflictException.class);
        }
    }
}
