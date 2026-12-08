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

    /** Expire (≥ 3 min), widen windows and pair players every second. */
    @Scheduled(
            fixedDelayString = "${app.matchmaking.sweep-interval-ms:1000}",
            initialDelayString = "${app.matchmaking.initial-delay-ms:5000}"
    )
    public void sweep() {
        try {
            MatchingCycleResult result = matchmakingEngine.runCycle();
            if (!result.createdMatches().isEmpty() || !result.expiredEntries().isEmpty()) {
                log.info("Matchmaking sweep: {} match(es) created, {} entr(y/ies) expired",
                        result.createdMatches().size(), result.expiredEntries().size());
            }
        } catch (RuntimeException ex) {
            log.warn("Matchmaking sweep failed; retrying on next tick", ex);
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
