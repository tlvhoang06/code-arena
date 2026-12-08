package com.codearena.modules.match.queue;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.ZoneOffset;
import java.util.List;

import static com.codearena.modules.match.queue.QueueTestData.NOW;
import static com.codearena.modules.match.queue.QueueTestData.readyMatch;
import static com.codearena.modules.match.queue.QueueTestData.searching;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MatchmakingSchedulerTest {

    @Mock
    private MatchmakingEngine engine;

    private MatchmakingScheduler scheduler;

    @BeforeEach
    void setUp() {
        scheduler = new MatchmakingScheduler(engine, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    @Test
    void sweepExpiresFirstThenPairs() {
        when(engine.expireStaleEntries()).thenReturn(List.of(searching(3L, 3L, 1200, NOW.minusSeconds(180))));
        when(engine.pairPlayers()).thenReturn(new MatchingCycleResult(
                List.of(readyMatch(42L, 1L, 1200, 2L, 1200, NOW))));

        scheduler.sweep();

        InOrder inOrder = inOrder(engine);
        inOrder.verify(engine).expireStaleEntries();
        inOrder.verify(engine).pairPlayers();
    }

    @Test
    void failingPairingDoesNotBlockExpiry() {
        // A pair that always fails (e.g. problem selection error) must not keep players stuck forever:
        // expiry runs in its own transaction and still happens on every tick.
        when(engine.expireStaleEntries()).thenReturn(List.of(searching(3L, 3L, 1200, NOW.minusSeconds(180))));
        when(engine.pairPlayers()).thenThrow(new IllegalStateException("problems table unavailable"));

        assertThatCode(scheduler::sweep).doesNotThrowAnyException();
        assertThatCode(scheduler::sweep).doesNotThrowAnyException();

        verify(engine, times(2)).expireStaleEntries();
    }

    @Test
    void failingExpiryDoesNotBlockPairing() {
        when(engine.expireStaleEntries()).thenThrow(new IllegalStateException("db down"));
        when(engine.pairPlayers()).thenReturn(MatchingCycleResult.empty());

        assertThatCode(scheduler::sweep).doesNotThrowAnyException();

        verify(engine).pairPlayers();
    }

    @Test
    void cleanupPurgesFinishedEntries() {
        when(engine.purgeFinishedEntries(NOW)).thenReturn(2);

        scheduler.cleanup();

        verify(engine).purgeFinishedEntries(NOW);
    }

    @Test
    void cleanupFailureDoesNotKillTheScheduler() {
        when(engine.purgeFinishedEntries(NOW)).thenThrow(new IllegalStateException("db down"));

        assertThatCode(scheduler::cleanup).doesNotThrowAnyException();
    }
}
