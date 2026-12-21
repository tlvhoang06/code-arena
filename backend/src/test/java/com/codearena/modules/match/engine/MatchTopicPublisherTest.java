package com.codearena.modules.match.engine;

import com.codearena.modules.match.engine.dto.MatchTopicPayloads;
import com.codearena.modules.match.engine.event.MatchTopicMessage;
import com.codearena.modules.match.queue.dto.StompEnvelope;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.SimpMessageSendingOperations;

import static com.codearena.modules.match.engine.EngineTestData.MATCH_ID;
import static com.codearena.modules.match.engine.EngineTestData.NOW;
import static com.codearena.modules.match.engine.EngineTestData.PLAYER_A;
import static com.codearena.modules.match.engine.EngineTestData.clockAt;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MatchTopicPublisherTest {

    @Mock
    private ObjectProvider<SimpMessageSendingOperations> messagingProvider;
    @Mock
    private SimpMessageSendingOperations messaging;

    private MatchTopicPublisher publisher;

    private final MatchTopicMessage message = new MatchTopicMessage(MATCH_ID, MatchTopicPayloads.PLAYER_READY,
            new MatchTopicPayloads.PlayerReady(MATCH_ID, PLAYER_A, true, false));

    @BeforeEach
    void setUp() {
        publisher = new MatchTopicPublisher(messagingProvider, clockAt(NOW));
    }

    @Test
    void sendsTheStandardEnvelopeToTheMatchTopic() {
        when(messagingProvider.getIfAvailable()).thenReturn(messaging);

        publisher.publish(message);

        verify(messaging).convertAndSend("/topic/match/42", new StompEnvelope<>(MatchTopicPayloads.PLAYER_READY, NOW,
                new MatchTopicPayloads.PlayerReady(MATCH_ID, PLAYER_A, true, false)));
    }

    @Test
    void withoutBrokerTheMessageIsOnlyLogged() {
        when(messagingProvider.getIfAvailable()).thenReturn(null);

        assertThatCode(() -> publisher.publish(message)).doesNotThrowAnyException();
    }

    @Test
    void aFailedPushNeverBubblesUp() {
        when(messagingProvider.getIfAvailable()).thenReturn(messaging);
        doThrow(new MessagingException("broker down")).when(messaging).convertAndSend(anyString(), any(Object.class));

        assertThatCode(() -> publisher.publish(message)).doesNotThrowAnyException();
    }
}
