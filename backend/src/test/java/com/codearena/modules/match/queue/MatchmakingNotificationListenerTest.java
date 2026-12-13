package com.codearena.modules.match.queue;

import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.QueueStatus;
import com.codearena.modules.match.queue.dto.MatchFoundPayload;
import com.codearena.modules.match.queue.dto.OpponentView;
import com.codearena.modules.match.queue.dto.QueueExpiredPayload;
import com.codearena.modules.match.queue.dto.StompEnvelope;
import com.codearena.modules.match.queue.event.MatchFoundEvent;
import com.codearena.modules.match.queue.event.QueueExpiredEvent;
import com.codearena.modules.match.queue.port.PlayerSnapshot;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.SimpMessageSendingOperations;

import java.time.Clock;
import java.time.ZoneOffset;

import static com.codearena.modules.match.queue.QueueTestData.NOW;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MatchmakingNotificationListenerTest {

    @Mock
    private ObjectProvider<SimpMessageSendingOperations> messagingProvider;
    @Mock
    private SimpMessageSendingOperations messaging;

    private MatchmakingNotificationListener listener;

    @BeforeEach
    void setUp() {
        listener = new MatchmakingNotificationListener(messagingProvider, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    @Test
    void matchFoundIsSentToEachPlayerWithTheOtherAsOpponent() {
        when(messagingProvider.getIfAvailable()).thenReturn(messaging);
        PlayerSnapshot coderA = new PlayerSnapshot(1L, "Coder A", 1350);
        PlayerSnapshot coderB = new PlayerSnapshot(2L, "Coder B", 1280);
        listener.onMatchFound(new MatchFoundEvent(42L, MatchMode.SOLO_RANKED, MatchStatus.READY,
                coderA, coderB, NOW.plusSeconds(15)));

        verify(messaging).convertAndSendToUser("1", "/queue/matchmaking", new StompEnvelope<>("MATCH_FOUND", NOW,
                new MatchFoundPayload(42L, MatchMode.SOLO_RANKED, MatchStatus.READY,
                        new OpponentView(2L, "Coder B", 1280), NOW.plusSeconds(15))));
        verify(messaging).convertAndSendToUser("2", "/queue/matchmaking", new StompEnvelope<>("MATCH_FOUND", NOW,
                new MatchFoundPayload(42L, MatchMode.SOLO_RANKED, MatchStatus.READY,
                        new OpponentView(1L, "Coder A", 1350), NOW.plusSeconds(15))));
    }

    @Test
    void queueExpiredIsSentToTheExpiredUser() {
        when(messagingProvider.getIfAvailable()).thenReturn(messaging);

        listener.onQueueExpired(new QueueExpiredEvent(10L, 1L));

        verify(messaging).convertAndSendToUser("1", "/queue/matchmaking",
                new StompEnvelope<>("QUEUE_EXPIRED", NOW, new QueueExpiredPayload(10L, QueueStatus.EXPIRED)));
    }

    @Test
    void doesNothingWhenNoBrokerIsConfigured() {
        when(messagingProvider.getIfAvailable()).thenReturn(null);

        assertThatCode(() -> listener.onQueueExpired(new QueueExpiredEvent(10L, 1L))).doesNotThrowAnyException();
    }

    @Test
    void pushFailureIsSwallowedAfterCommit() {
        when(messagingProvider.getIfAvailable()).thenReturn(messaging);
        doThrow(new MessagingException("broker down"))
                .when(messaging).convertAndSendToUser(anyString(), eq("/queue/matchmaking"), any(Object.class));

        assertThatCode(() -> listener.onQueueExpired(new QueueExpiredEvent(10L, 1L))).doesNotThrowAnyException();
    }
}
