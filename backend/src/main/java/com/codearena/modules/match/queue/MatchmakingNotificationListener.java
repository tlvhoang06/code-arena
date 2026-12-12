package com.codearena.modules.match.queue;

import com.codearena.modules.match.entity.QueueStatus;
import com.codearena.modules.match.queue.dto.MatchFoundPayload;
import com.codearena.modules.match.queue.dto.OpponentView;
import com.codearena.modules.match.queue.dto.QueueExpiredPayload;
import com.codearena.modules.match.queue.dto.StompEnvelope;
import com.codearena.modules.match.queue.event.MatchFoundEvent;
import com.codearena.modules.match.queue.event.QueueExpiredEvent;
import com.codearena.modules.match.queue.port.PlayerSnapshot;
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
 * Pushes queue results to {@code /user/queue/matchmaking} (api-contract 9.5) <b>after commit</b> only.
 *
 * <p>The messaging template is optional: the STOMP broker ({@code @EnableWebSocketMessageBroker}) is
 * shared infrastructure that is not configured in the repository yet. Until it is, events are only
 * logged and clients rely on polling {@code GET /api/matches/queue/status}.
 */
@Component
public class MatchmakingNotificationListener {

    static final String USER_DESTINATION = "/queue/matchmaking";
    static final String MATCH_FOUND = "MATCH_FOUND";
    static final String QUEUE_EXPIRED = "QUEUE_EXPIRED";

    private static final Logger log = LoggerFactory.getLogger(MatchmakingNotificationListener.class);

    private final ObjectProvider<SimpMessageSendingOperations> messagingProvider;
    private final Clock clock;

    @Autowired
    public MatchmakingNotificationListener(ObjectProvider<SimpMessageSendingOperations> messagingProvider) {
        this(messagingProvider, Clock.systemUTC());
    }

    MatchmakingNotificationListener(ObjectProvider<SimpMessageSendingOperations> messagingProvider, Clock clock) {
        this.messagingProvider = messagingProvider;
        this.clock = clock;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onMatchFound(MatchFoundEvent event) {
        sendToUser(event.playerA().id(), envelope(MATCH_FOUND, payloadFor(event, event.playerB())));
        sendToUser(event.playerB().id(), envelope(MATCH_FOUND, payloadFor(event, event.playerA())));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onQueueExpired(QueueExpiredEvent event) {
        sendToUser(event.userId(),
                envelope(QUEUE_EXPIRED, new QueueExpiredPayload(event.queueId(), QueueStatus.EXPIRED)));
    }

    private static MatchFoundPayload payloadFor(MatchFoundEvent event, PlayerSnapshot opponent) {
        return new MatchFoundPayload(
                event.matchId(),
                event.mode(),
                event.status(),
                OpponentView.of(opponent),
                event.readyDeadlineAt()
        );
    }

    private <T> StompEnvelope<T> envelope(String type, T data) {
        return new StompEnvelope<>(type, clock.instant(), data);
    }

    private void sendToUser(Long userId, StompEnvelope<?> message) {
        SimpMessageSendingOperations messaging = messagingProvider.getIfAvailable();
        if (messaging == null) {
            log.debug("STOMP broker not configured; {} for user {} not pushed", message.type(), userId);
            return;
        }
        try {
            // Spring user destination: the client subscribes to /user/queue/matchmaking; the user is
            // identified by the STOMP Principal name, which is the userId (JWT "sub").
            messaging.convertAndSendToUser(String.valueOf(userId), USER_DESTINATION, message);
        } catch (RuntimeException ex) {
            // The DB transaction is already committed: never let a push failure bubble up.
            log.warn("Failed to push {} to user {}", message.type(), userId, ex);
        }
    }
}
