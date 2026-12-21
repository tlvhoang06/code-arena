package com.codearena.modules.contest.service;

import com.codearena.modules.contest.domain.Contest;
import com.codearena.modules.contest.domain.ContestRepository;
import com.codearena.modules.contest.domain.ContestStatus;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Which steps {@link ContestStatusTransitioner} takes and announces. */
class ContestStatusTransitionerTest {

    private static final Instant START = Instant.parse("2026-12-01T14:00:00Z");
    private static final Instant END = Instant.parse("2026-12-01T16:00:00Z");

    private final ContestRepository contests = mock(ContestRepository.class);
    private final ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
    private final ContestStatusTransitioner transitioner = new ContestStatusTransitioner(contests, events);

    @Test
    void opensAContestAtItsStart() {
        givenContest(ContestStatus.UPCOMING);
        when(contests.advanceStatus(7L, ContestStatus.UPCOMING, ContestStatus.ACTIVE)).thenReturn(1);

        assertThat(transitioner.advance(7L, START)).isEqualTo(1);

        ArgumentCaptor<ContestStatusChangedEvent> event = ArgumentCaptor.forClass(ContestStatusChangedEvent.class);
        verify(events).publishEvent(event.capture());
        assertThat(event.getValue().previousStatus()).isEqualTo(ContestStatus.UPCOMING);
        assertThat(event.getValue().newStatus()).isEqualTo(ContestStatus.ACTIVE);
        assertThat(event.getValue().startTime()).isEqualTo(START);
    }

    @Test
    void goesThroughActiveWhenAnUpcomingContestIsFoundAfterItsEnd() {
        givenContest(ContestStatus.UPCOMING);
        when(contests.advanceStatus(eq(7L), any(), any())).thenReturn(1);

        assertThat(transitioner.advance(7L, END.plusSeconds(60))).isEqualTo(2);

        verify(contests).advanceStatus(7L, ContestStatus.UPCOMING, ContestStatus.ACTIVE);
        verify(contests).advanceStatus(7L, ContestStatus.ACTIVE, ContestStatus.CLOSED);
        verify(events, times(2)).publishEvent(any(ContestStatusChangedEvent.class));
    }

    @Test
    void announcesNothingWhenAnotherSweepMovedItFirst() {
        givenContest(ContestStatus.ACTIVE);
        when(contests.advanceStatus(7L, ContestStatus.ACTIVE, ContestStatus.CLOSED)).thenReturn(0);

        assertThat(transitioner.advance(7L, END)).isZero();

        verify(events, never()).publishEvent(any());
    }

    @Test
    void leavesAContestAloneBeforeItsStart() {
        givenContest(ContestStatus.UPCOMING);

        assertThat(transitioner.advance(7L, START.minusSeconds(1))).isZero();

        verify(contests, never()).advanceStatus(anyLong(), any(), any());
    }

    private void givenContest(ContestStatus status) {
        Contest contest = mock(Contest.class);
        when(contest.getId()).thenReturn(7L);
        when(contest.getStatus()).thenReturn(status);
        when(contest.getStartTime()).thenReturn(START);
        when(contest.getEndTime()).thenReturn(END);
        when(contest.statusAt(any())).thenAnswer(call -> ContestStatus.at(call.getArgument(0), START, END));
        when(contests.findById(7L)).thenReturn(Optional.of(contest));
    }
}
