package com.codearena.modules.contest.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.simp.SimpMessageSendingOperations;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.Clock;
import java.time.Instant;

/**
 * Pushes {@code CONTEST_STATUS_CHANGED} to {@code /topic/contest/{contestId}} once the change is committed,
 * in the standard {@code {type, serverTime, data}} envelope (api-contract §9.4).
 */
@Component
class ContestStatusPublisher {

    static final String TOPIC_PREFIX = "/topic/contest/";
    static final String CONTEST_STATUS_CHANGED = "CONTEST_STATUS_CHANGED";

    private static final Logger log = LoggerFactory.getLogger(ContestStatusPublisher.class);

    private final ObjectProvider<SimpMessageSendingOperations> messagingProvider;
    private final Clock clock;

    @Autowired
    ContestStatusPublisher(ObjectProvider<SimpMessageSendingOperations> messagingProvider) {
        this(messagingProvider, Clock.systemUTC());
    }

    ContestStatusPublisher(ObjectProvider<SimpMessageSendingOperations> messagingProvider, Clock clock) {
        this.messagingProvider = messagingProvider;
        this.clock = clock;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void publish(ContestStatusChangedEvent event) {
        SimpMessageSendingOperations messaging = messagingProvider.getIfAvailable();
        if (messaging == null) {
            log.debug("STOMP broker not configured; status change of contest {} not pushed", event.contestId());
            return;
        }
        try {
            messaging.convertAndSend(TOPIC_PREFIX + event.contestId(), new Envelope(
                    CONTEST_STATUS_CHANGED,
                    clock.instant(),
                    new Payload(event.contestId(), event.previousStatus().name(), event.newStatus().name(),
                            event.startTime(), event.endTime())));
        } catch (RuntimeException ex) {
            // The status is already committed; a lost message only means clients learn it from the API.
            log.warn("Failed to push the status change of contest {}", event.contestId(), ex);
        }
    }

    record Envelope(String type, Instant serverTime, Payload data) {
    }

    /** {@code endTime} is extra to the contract example, so a client can start the countdown to the end. */
    record Payload(long contestId, String previousStatus, String newStatus, Instant startTime, Instant endTime) {
    }
}
