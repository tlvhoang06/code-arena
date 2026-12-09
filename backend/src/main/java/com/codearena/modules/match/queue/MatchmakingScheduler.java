package com.codearena.modules.match.queue;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;

/**
 * Periodic queue worker. {@code fixedDelay} never overlaps a run with itself, and the DB row locks in
 * {@link MatchmakingEngine} keep it safe against join-triggered sweeps and other app instances.
 * Disable with {@code app.matchmaking.scheduler.enabled=false}.
 */
@Component
@ConditionalOnProperty(prefix = "app.matchmaking.scheduler", name = "enabled", havingValue = "true", matchIfMissing = true)
public class MatchmakingScheduler {

    private static final Logger log = LoggerFactory.getLogger(MatchmakingScheduler.class);

    private final MatchmakingEngine matchmakingEngine;
    private final Clock clock;

    @Autowired
    public MatchmakingScheduler(MatchmakingEngine matchmakingEngine) {
        this(matchmakingEngine, Clock.systemUTC());
    }

    MatchmakingScheduler(MatchmakingEngine matchmakingEngine, Clock clock) {
        this.matchmakingEngine = matchmakingEngine;
        this.clock = clock;
    }

    /**
     * Every second: expire (≥ 3 min), then widen windows and pair players. The two steps are separate
     * transactions with separate error handling, so a failing pairing step never blocks expiry (and
     * vice versa). See {@link MatchmakingEngine}.
     */
    @Scheduled(
            fixedDelayString = "${app.matchmaking.sweep-interval-ms:1000}",
            initialDelayString = "${app.matchmaking.initial-delay-ms:5000}"
    )
    public void sweep() {
        try {
            int expired = matchmakingEngine.expireStaleEntries().size();
            if (expired > 0) {
                log.info("Matchmaking sweep: {} entr(y/ies) expired", expired);
            }
        } catch (RuntimeException ex) {
            log.warn("Matchmaking expiry failed; retrying on next tick", ex);
        }

        try {
            int created = matchmakingEngine.pairPlayers().createdMatches().size();
            if (created > 0) {
                log.info("Matchmaking sweep: {} match(es) created", created);
            }
        } catch (RuntimeException ex) {
            log.warn("Matchmaking pairing failed; retrying on next tick", ex);
        }
    }

    /** Delete finished queue rows once their 3-minute window is over (every 30s). */
    @Scheduled(
            fixedDelayString = "${app.matchmaking.cleanup-interval-ms:30000}",
            initialDelayString = "${app.matchmaking.initial-delay-ms:5000}"
    )
    public void cleanup() {
        try {
            int deleted = matchmakingEngine.purgeFinishedEntries(clock.instant());
            if (deleted > 0) {
                log.debug("Matchmaking cleanup removed {} finished queue entr(y/ies)", deleted);
            }
        } catch (RuntimeException ex) {
            log.warn("Matchmaking cleanup failed; retrying on next tick", ex);
        }
    }
}
