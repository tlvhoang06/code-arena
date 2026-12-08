package com.codearena.modules.match.queue;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.ZoneOffset;
import java.util.List;

import static com.codearena.modules.match.queue.QueueTestData.NOW;
import static com.codearena.modules.match.queue.QueueTestData.readyMatch;
import static com.codearena.modules.match.queue.QueueTestData.searching;
import static org.assertj.core.api.Assertions.assertThatCode;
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
    void sweepRunsOneCycle() {
        when(engine.runCycle()).thenReturn(new MatchingCycleResult(
                List.of(readyMatch(42L, 1L, 1200, 2L, 1200, NOW)),
                List.of(searching(3L, 3L, 1200, NOW.minusSeconds(180)))));

        scheduler.sweep();

        verify(engine).runCycle();
    }

    @Test
    void sweepFailureDoesNotKillTheScheduler() {
        when(engine.runCycle()).thenThrow(new IllegalStateException("db down"));

        assertThatCode(scheduler::sweep).doesNotThrowAnyException();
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
