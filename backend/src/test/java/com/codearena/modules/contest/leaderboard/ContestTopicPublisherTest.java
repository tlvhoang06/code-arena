package com.codearena.modules.contest.leaderboard;

import com.codearena.modules.contest.leaderboard.dto.ContestTopicPayloads;
import com.codearena.modules.contest.leaderboard.dto.ContestTopicPayloads.ContestLeaderboardUpdated;
import com.codearena.modules.contest.leaderboard.dto.ContestTopicPayloads.TopEntry;
import com.codearena.modules.contest.leaderboard.dto.ContestTopicPayloads.UpdatedEntry;
import com.codearena.modules.contest.leaderboard.event.ContestLeaderboardUpdatedEvent;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.SimpMessageSendingOperations;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ContestTopicPublisherTest {

    private static final Instant NOW = Instant.parse("2026-12-10T10:35:00Z");

    @Mock
    private ContestLeaderboardService leaderboardService;

    @Mock
    private ObjectProvider<SimpMessageSendingOperations> messagingProvider;

    @Mock
    private SimpMessageSendingOperations messaging;

    private ContestTopicPublisher publisher;
    private ContestLeaderboardUpdated payload;
    private ContestLeaderboardUpdatedEvent event;

    @BeforeEach
    void setUp() {
        publisher = new ContestTopicPublisher(leaderboardService, messagingProvider, Clock.fixed(NOW, ZoneOffset.UTC));
        payload = new ContestLeaderboardUpdated(
                5L,
                new UpdatedEntry(1L, "coder_a", 200, 30, 2, 1, 2),
                10,
                List.of(new TopEntry(1L, "coder_a", 200, 30, 2, 1)),
                12L,
                false
        );
        event = new ContestLeaderboardUpdatedEvent(5L, 1L, 2);
    }

    @Test
    void sendsStandardEnvelopeToContestTopicAfterCommit() {
        when(messagingProvider.getIfAvailable()).thenReturn(messaging);
        when(leaderboardService.buildUpdatePayload(5L, 1L, 2)).thenReturn(Optional.of(payload));

        publisher.publish(event);

        verify(messaging).convertAndSend(
                "/topic/contest/5",
                new ContestTopicPublisher.StompEnvelope<>(
                        ContestTopicPayloads.CONTEST_LEADERBOARD_UPDATED,
                        NOW,
                        payload
                )
        );
    }

    @Test
    void skipsQueryAndSendWhenStompBrokerIsNotConfigured() {
        when(messagingProvider.getIfAvailable()).thenReturn(null);

        assertThatCode(() -> publisher.publish(event)).doesNotThrowAnyException();
        verifyNoInteractions(leaderboardService);
    }

    @Test
    void swallowsBrokerExceptionAfterCommit() {
        when(messagingProvider.getIfAvailable()).thenReturn(messaging);
        when(leaderboardService.buildUpdatePayload(5L, 1L, 2)).thenReturn(Optional.of(payload));
        doThrow(new MessagingException("broker down")).when(messaging).convertAndSend(anyString(), any(Object.class));

        assertThatCode(() -> publisher.publish(event)).doesNotThrowAnyException();
    }

    @Test
    void swallowsQueryExceptionWhenBuildingPayloadAfterCommit() {
        when(messagingProvider.getIfAvailable()).thenReturn(messaging);
        when(leaderboardService.buildUpdatePayload(5L, 1L, 2))
                .thenThrow(new DataAccessResourceFailureException("db timeout"));

        assertThatCode(() -> publisher.publish(event)).doesNotThrowAnyException();
        verifyNoInteractions(messaging);
    }

    @Test
    void evaluatesShouldRefetchBoundaryIncludingFirstTimeEntry() {
        assertThat(ContestLeaderboardService.shouldRefetch(3, null)).isTrue();
        assertThat(ContestLeaderboardService.shouldRefetch(10, null)).isTrue();
        assertThat(ContestLeaderboardService.shouldRefetch(11, null)).isTrue();
        assertThat(ContestLeaderboardService.shouldRefetch(10, 10)).isFalse();
        assertThat(ContestLeaderboardService.shouldRefetch(5, 11)).isTrue();
        assertThat(ContestLeaderboardService.shouldRefetch(11, 5)).isTrue();
    }
}
