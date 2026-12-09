package com.codearena.modules.match.queue;

import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.MatchmakingQueueEntry;
import com.codearena.modules.match.entity.QueueStatus;
import com.codearena.modules.match.queue.event.MatchFoundEvent;
import com.codearena.modules.match.queue.event.QueueExpiredEvent;
import com.codearena.modules.match.queue.port.PlayerDirectory;
import com.codearena.modules.match.queue.port.PlayerSnapshot;
import com.codearena.modules.match.queue.port.ProblemSelectorPort;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.MatchmakingQueueRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.time.Clock;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static com.codearena.modules.match.queue.QueueTestData.NOW;
import static com.codearena.modules.match.queue.QueueTestData.searching;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MatchmakingEngineTest {

    @Mock
    private MatchmakingQueueRepository queueRepository;
    @Mock
    private MatchRepository matchRepository;
    @Mock
    private PlayerDirectory playerDirectory;
    @Mock
    private ProblemSelectorPort problemSelector;
    @Mock
    private ApplicationEventPublisher eventPublisher;

    private MatchmakingEngine engine;

    @BeforeEach
    void setUp() {
        engine = new MatchmakingEngine(queueRepository, matchRepository, playerDirectory, problemSelector,
                eventPublisher, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    @Test
    void readsTheClockOnlyAfterLockingTheRows() {
        Clock clock = mock(Clock.class);
        when(clock.instant()).thenReturn(NOW);
        when(queueRepository.lockSearchingEntries()).thenReturn(List.of(searching(10, 1, 1200, NOW)));
        engine = new MatchmakingEngine(queueRepository, matchRepository, playerDirectory, problemSelector,
                eventPublisher, clock);

        engine.pairPlayers();

        InOrder inOrder = inOrder(queueRepository, clock);
        inOrder.verify(queueRepository).lockSearchingEntries();
        inOrder.verify(clock).instant();
    }

    @Test
    void matchIsNeverCreatedBeforeEitherPlayerJoined() {
        // A row committed just before the lock query has joined_at == the sweep's "now":
        // created_at must still be >= joined_at so queue/status can find the matchId.
        MatchmakingQueueEntry a = searching(10, 1, 1200, NOW.minusSeconds(30));
        MatchmakingQueueEntry b = searching(11, 2, 1210, NOW);
        when(queueRepository.lockSearchingEntries()).thenReturn(List.of(a, b));
        when(playerDirectory.findPlayers(anyCollection())).thenReturn(Map.of());
        when(problemSelector.selectProblem(anyLong(), anyInt(), anyLong(), anyInt())).thenReturn(Optional.empty());
        when(matchRepository.save(any(Match.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Match match = engine.pairPlayers().createdMatches().get(0);

        assertThat(match.getCreatedAt()).isAfterOrEqualTo(a.getJoinedAt()).isAfterOrEqualTo(b.getJoinedAt());
    }

    @Test
    void emptyQueueDoesNothing() {
        when(queueRepository.lockSearchingEntries()).thenReturn(List.of());

        MatchingCycleResult result = engine.pairPlayers();

        assertThat(result.createdMatches()).isEmpty();
        verifyNoInteractions(matchRepository, playerDirectory, problemSelector, eventPublisher);
    }

    @Test
    void pairsCompatiblePlayersIntoReadyRankedMatch() {
        MatchmakingQueueEntry a = searching(10, 1, 1350, NOW.minusSeconds(20));
        MatchmakingQueueEntry b = searching(11, 2, 1280, NOW.minusSeconds(5));
        when(queueRepository.lockSearchingEntries()).thenReturn(List.of(a, b));
        when(playerDirectory.findPlayers(anyCollection())).thenReturn(Map.of(
                1L, new PlayerSnapshot(1L, "Coder A", 1350),
                2L, new PlayerSnapshot(2L, "Coder B", 1280)
        ));
        when(problemSelector.selectProblem(1L, 1350, 2L, 1280)).thenReturn(Optional.of(5L));
        when(matchRepository.save(any(Match.class))).thenAnswer(invocation -> {
            Match saved = invocation.getArgument(0);
            saved.setId(42L);
            return saved;
        });

        MatchingCycleResult result = engine.pairPlayers();

        ArgumentCaptor<Match> matchCaptor = ArgumentCaptor.forClass(Match.class);
        verify(matchRepository).save(matchCaptor.capture());
        Match match = matchCaptor.getValue();
        assertThat(match.getMode()).isEqualTo(MatchMode.SOLO_RANKED);
        assertThat(match.isRanked()).isTrue();
        assertThat(match.getStatus()).isEqualTo(MatchStatus.READY);
        assertThat(match.getPlayerAId()).isEqualTo(1L);
        assertThat(match.getPlayerBId()).isEqualTo(2L);
        assertThat(match.getPlayerAEloBefore()).isEqualTo(1350);
        assertThat(match.getPlayerBEloBefore()).isEqualTo(1280);
        assertThat(match.getProblemId()).isEqualTo(5L);
        assertThat(match.getCreatedAt()).isEqualTo(NOW);
        assertThat(match.getReadyDeadlineAt()).isEqualTo(NOW.plusSeconds(15));
        assertThat(match.getDurationSeconds()).isEqualTo(Match.DEFAULT_DURATION_SECONDS);

        assertThat(a.getStatus()).isEqualTo(QueueStatus.MATCHED);
        assertThat(b.getStatus()).isEqualTo(QueueStatus.MATCHED);
        assertThat(result.createdMatches()).containsExactly(match);
        assertThat(result.matchIdFor(1L)).contains(42L);
        assertThat(result.matchIdFor(2L)).contains(42L);
        assertThat(result.matchIdFor(3L)).isEmpty();

        ArgumentCaptor<MatchFoundEvent> eventCaptor = ArgumentCaptor.forClass(MatchFoundEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        MatchFoundEvent event = eventCaptor.getValue();
        assertThat(event.matchId()).isEqualTo(42L);
        assertThat(event.status()).isEqualTo(MatchStatus.READY);
        assertThat(event.playerA()).isEqualTo(new PlayerSnapshot(1L, "Coder A", 1350));
        assertThat(event.playerB()).isEqualTo(new PlayerSnapshot(2L, "Coder B", 1280));
        assertThat(event.readyDeadlineAt()).isEqualTo(NOW.plusSeconds(15));
    }

    @Test
    void createsMatchWithoutProblemWhenSelectorHasNone() {
        MatchmakingQueueEntry a = searching(10, 1, 1200, NOW);
        MatchmakingQueueEntry b = searching(11, 2, 1200, NOW);
        when(queueRepository.lockSearchingEntries()).thenReturn(List.of(a, b));
        when(playerDirectory.findPlayers(anyCollection())).thenReturn(Map.of());
        when(problemSelector.selectProblem(anyLong(), anyInt(), anyLong(), anyInt())).thenReturn(Optional.empty());
        when(matchRepository.save(any(Match.class))).thenAnswer(invocation -> invocation.getArgument(0));

        MatchingCycleResult result = engine.pairPlayers();

        assertThat(result.createdMatches()).hasSize(1);
        assertThat(result.createdMatches().get(0).getProblemId()).isNull();
        ArgumentCaptor<MatchFoundEvent> eventCaptor = ArgumentCaptor.forClass(MatchFoundEvent.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        // Unknown display name falls back to the queue snapshot's id + ELO.
        assertThat(eventCaptor.getValue().playerA()).isEqualTo(new PlayerSnapshot(1L, null, 1200));
    }

    @Test
    void doesNotPairWhenEloGapExceedsWindowButRefreshesTolerance() {
        MatchmakingQueueEntry a = searching(10, 1, 1200, NOW.minusSeconds(16));
        MatchmakingQueueEntry b = searching(11, 2, 1400, NOW.minusSeconds(31));
        when(queueRepository.lockSearchingEntries()).thenReturn(List.of(a, b));

        MatchingCycleResult result = engine.pairPlayers();

        assertThat(result.createdMatches()).isEmpty();
        assertThat(a.getStatus()).isEqualTo(QueueStatus.SEARCHING);
        assertThat(b.getStatus()).isEqualTo(QueueStatus.SEARCHING);
        assertThat(a.getCurrentTolerance()).isEqualTo(150);
        assertThat(b.getCurrentTolerance()).isEqualTo(200);
        verify(matchRepository, never()).save(any());
        verifyNoInteractions(eventPublisher);
    }

    @Test
    void expireStaleEntriesMarksLockedRowsExpiredAndPublishesQueueExpired() {
        MatchmakingQueueEntry first = searching(10, 1, 1200, NOW.minusSeconds(180));
        MatchmakingQueueEntry second = searching(12, 3, 1500, NOW.minusSeconds(240));
        when(queueRepository.lockExpiredSearchingEntries(NOW)).thenReturn(List.of(first, second));

        List<MatchmakingQueueEntry> expired = engine.expireStaleEntries();

        assertThat(expired).containsExactly(first, second);
        assertThat(first.getStatus()).isEqualTo(QueueStatus.EXPIRED);
        assertThat(second.getStatus()).isEqualTo(QueueStatus.EXPIRED);
        verify(eventPublisher).publishEvent(new QueueExpiredEvent(10L, 1L));
        verify(eventPublisher).publishEvent(new QueueExpiredEvent(12L, 3L));
        // Expiry never touches the pairing side.
        verify(queueRepository, never()).lockSearchingEntries();
        verifyNoInteractions(matchRepository, problemSelector);
    }

    @Test
    void expireStaleEntriesWithNothingToExpireDoesNothing() {
        when(queueRepository.lockExpiredSearchingEntries(NOW)).thenReturn(List.of());

        assertThat(engine.expireStaleEntries()).isEmpty();
        verifyNoInteractions(eventPublisher);
    }

    @Test
    void pairingSkipsEntriesPastTheirExpiryWithoutExpiringThem() {
        // Same ELO, so they would pair if the first one were still inside its 3 minutes.
        MatchmakingQueueEntry stale = searching(10, 1, 1200, NOW.minusSeconds(180));
        MatchmakingQueueEntry other = searching(11, 2, 1200, NOW);
        when(queueRepository.lockSearchingEntries()).thenReturn(List.of(stale, other));

        MatchingCycleResult result = engine.pairPlayers();

        assertThat(result.createdMatches()).isEmpty();
        // Left SEARCHING for expireStaleEntries(); the pairing step never publishes QUEUE_EXPIRED.
        assertThat(stale.getStatus()).isEqualTo(QueueStatus.SEARCHING);
        assertThat(other.getStatus()).isEqualTo(QueueStatus.SEARCHING);
        verify(matchRepository, never()).save(any());
        verifyNoInteractions(eventPublisher);
    }

    @Test
    void pairingFailurePropagatesSoItsTransactionRollsBack() {
        // The scheduler catches it; expiry runs in its own transaction and is unaffected.
        MatchmakingQueueEntry a = searching(10, 1, 1200, NOW);
        MatchmakingQueueEntry b = searching(11, 2, 1200, NOW);
        when(queueRepository.lockSearchingEntries()).thenReturn(List.of(a, b));
        when(playerDirectory.findPlayers(anyCollection())).thenReturn(Map.of());
        when(problemSelector.selectProblem(anyLong(), anyInt(), anyLong(), anyInt()))
                .thenThrow(new IllegalStateException("problems table unavailable"));

        assertThatThrownBy(() -> engine.pairPlayers()).isInstanceOf(IllegalStateException.class);
        verifyNoInteractions(eventPublisher);
    }

    @Test
    void purgeDelegatesToRepository() {
        when(queueRepository.deleteFinishedEntriesExpiredBefore(NOW)).thenReturn(3);

        assertThat(engine.purgeFinishedEntries(NOW)).isEqualTo(3);
    }
}
