package com.codearena.modules.match.room;

import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.codearena.modules.match.queue.dto.StompEnvelope;
import com.codearena.modules.match.room.dto.RoomTopicPayloads;
import com.codearena.modules.match.room.event.RoomTopicMessage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.SimpMessageSendingOperations;

import static com.codearena.modules.match.room.RoomTestData.CODE;
import static com.codearena.modules.match.room.RoomTestData.GUEST;
import static com.codearena.modules.match.room.RoomTestData.NOW;
import static com.codearena.modules.match.room.RoomTestData.clockAt;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RoomTopicPublisherTest {

    @Mock
    private ObjectProvider<SimpMessageSendingOperations> messagingProvider;
    @Mock
    private SimpMessageSendingOperations messaging;

    private RoomTopicPublisher publisher;

    private final RoomTopicPayloads.PlayerLeft payload =
            new RoomTopicPayloads.PlayerLeft(CODE, GUEST, RoomTopicPayloads.ROLE_GUEST, PrivateRoomStatus.WAITING);
    private final RoomTopicMessage message = new RoomTopicMessage(CODE, RoomTopicPayloads.PLAYER_LEFT, payload);

    @BeforeEach
    void setUp() {
        publisher = new RoomTopicPublisher(messagingProvider, clockAt(NOW));
    }

    @Test
    void sendsTheStandardEnvelopeToTheRoomTopic() {
        when(messagingProvider.getIfAvailable()).thenReturn(messaging);

        publisher.publish(message);

        verify(messaging).convertAndSend("/topic/room/A3B7K9",
                new StompEnvelope<>(RoomTopicPayloads.PLAYER_LEFT, NOW, payload));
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
