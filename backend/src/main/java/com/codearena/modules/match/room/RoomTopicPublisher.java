package com.codearena.modules.match.room;

import com.codearena.modules.match.queue.dto.StompEnvelope;
import com.codearena.modules.match.room.event.RoomTopicMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.simp.SimpMessageSendingOperations;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.Clock;

/**
 * Pushes {@link RoomTopicMessage}s to {@code /topic/room/{roomCode}} in the standard envelope
 * {@code {type, serverTime, data}} (api-contract 9.3).
 *
 * <p>{@code AFTER_COMMIT}: sent only once the lobby change is committed, never for a rollback.
 * {@code fallbackExecution = true}: a message published outside a transaction is sent immediately.
 *
 * <p>The STOMP broker is shared infrastructure not configured yet; until it is, messages are only logged and
 * clients rely on {@code GET /api/rooms/{code}}.
 */
@Component
public class RoomTopicPublisher {

    static final String TOPIC_PREFIX = "/topic/room/";

    private static final Logger log = LoggerFactory.getLogger(RoomTopicPublisher.class);

    private final ObjectProvider<SimpMessageSendingOperations> messagingProvider;
    private final Clock clock;

    @Autowired
    public RoomTopicPublisher(ObjectProvider<SimpMessageSendingOperations> messagingProvider) {
        this(messagingProvider, Clock.systemUTC());
    }

    RoomTopicPublisher(ObjectProvider<SimpMessageSendingOperations> messagingProvider, Clock clock) {
        this.messagingProvider = messagingProvider;
        this.clock = clock;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void publish(RoomTopicMessage message) {
        SimpMessageSendingOperations messaging = messagingProvider.getIfAvailable();
        if (messaging == null) {
            log.debug("STOMP broker not configured; {} of room {} not pushed", message.type(), message.roomCode());
            return;
        }
        try {
            messaging.convertAndSend(TOPIC_PREFIX + message.roomCode(),
                    new StompEnvelope<>(message.type(), clock.instant(), message.data()));
        } catch (RuntimeException ex) {
            // The DB change is already committed: a failed push must never bubble up to the caller.
            log.warn("Failed to push {} of room {}", message.type(), message.roomCode(), ex);
        }
    }
}
