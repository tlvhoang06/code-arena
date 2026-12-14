package com.codearena.modules.match.engine;

import com.codearena.modules.match.engine.event.MatchTopicMessage;
import com.codearena.modules.match.queue.dto.StompEnvelope;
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
 * Pushes {@link MatchTopicMessage}s to {@code /topic/match/{matchId}} in the standard envelope
 * {@code {type, serverTime, data}} (api-contract 9.2).
 *
 * <p>{@code AFTER_COMMIT}: a message published inside a transaction is only sent once that transaction has
 * committed (never for a rollback). {@code fallbackExecution = true}: a message published outside any
 * transaction (heartbeat/tab-leave warnings, scheduler notices) is sent immediately.
 *
 * <p>The STOMP broker ({@code @EnableWebSocketMessageBroker}) is shared infrastructure not configured yet;
 * until it is, messages are only logged and clients rely on {@code GET /api/matches/{id}}.
 */
@Component
public class MatchTopicPublisher {

    static final String TOPIC_PREFIX = "/topic/match/";

    private static final Logger log = LoggerFactory.getLogger(MatchTopicPublisher.class);

    private final ObjectProvider<SimpMessageSendingOperations> messagingProvider;
    private final Clock clock;

    @Autowired
    public MatchTopicPublisher(ObjectProvider<SimpMessageSendingOperations> messagingProvider) {
        this(messagingProvider, Clock.systemUTC());
    }

    MatchTopicPublisher(ObjectProvider<SimpMessageSendingOperations> messagingProvider, Clock clock) {
        this.messagingProvider = messagingProvider;
        this.clock = clock;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void publish(MatchTopicMessage message) {
        SimpMessageSendingOperations messaging = messagingProvider.getIfAvailable();
        if (messaging == null) {
            log.debug("STOMP broker not configured; {} of match {} not pushed", message.type(), message.matchId());
            return;
        }
        try {
            messaging.convertAndSend(TOPIC_PREFIX + message.matchId(),
                    new StompEnvelope<>(message.type(), clock.instant(), message.data()));
        } catch (RuntimeException ex) {
            // The DB change is already committed: a failed push must never bubble up to the caller.
            log.warn("Failed to push {} of match {}", message.type(), message.matchId(), ex);
        }
    }
}
