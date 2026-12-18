package com.codearena.modules.contest.leaderboard;

import com.codearena.modules.contest.leaderboard.dto.ContestTopicPayloads;
import com.codearena.modules.contest.leaderboard.event.ContestLeaderboardUpdatedEvent;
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
 * Pushes {@link ContestLeaderboardUpdatedEvent} payloads to {@code /topic/contest/{contestId}}
 * in the standard {@code {type, serverTime, data}} envelope (api-contract §9.4).
 *
 * <p>Snapshot queries execute here in {@code AFTER_COMMIT} so concurrent score updates see each other's
 * committed state and notification failures never roll back the scoring transaction.
 */
@Component
public class ContestTopicPublisher {

    static final String TOPIC_PREFIX = "/topic/contest/";

    private static final Logger log = LoggerFactory.getLogger(ContestTopicPublisher.class);

    private final ContestLeaderboardService leaderboardService;
    private final ObjectProvider<SimpMessageSendingOperations> messagingProvider;
    private final Clock clock;

    @Autowired
    public ContestTopicPublisher(
            ContestLeaderboardService leaderboardService,
            ObjectProvider<SimpMessageSendingOperations> messagingProvider
    ) {
        this(leaderboardService, messagingProvider, Clock.systemUTC());
    }

    ContestTopicPublisher(
            ContestLeaderboardService leaderboardService,
            ObjectProvider<SimpMessageSendingOperations> messagingProvider,
            Clock clock
    ) {
        this.leaderboardService = leaderboardService;
        this.messagingProvider = messagingProvider;
        this.clock = clock;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void publish(ContestLeaderboardUpdatedEvent event) {
        SimpMessageSendingOperations messaging = messagingProvider.getIfAvailable();
        if (messaging == null) {
            log.debug("STOMP broker not configured; {} of contest {} not pushed",
                    ContestTopicPayloads.CONTEST_LEADERBOARD_UPDATED, event.contestId());
            return;
        }
        try {
            leaderboardService.buildUpdatePayload(event.contestId(), event.userId(), event.previousRank())
                    .ifPresent(payload -> messaging.convertAndSend(
                            TOPIC_PREFIX + event.contestId(),
                            new StompEnvelope<>(
                                    ContestTopicPayloads.CONTEST_LEADERBOARD_UPDATED,
                                    clock.instant(),
                                    payload
                            )
                    ));
        } catch (RuntimeException ex) {
            // The DB score change is already committed; never bubble notification/query failures to the caller.
            log.warn("Failed to push leaderboard update for contest {}", event.contestId(), ex);
        }
    }

    record StompEnvelope<T>(String type, Instant serverTime, T data) {
    }
}
