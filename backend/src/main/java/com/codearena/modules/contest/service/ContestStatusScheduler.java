package com.codearena.modules.contest.service;

import com.codearena.modules.contest.domain.ContestRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;

/**
 * Keeps the {@code status} column of contests in step with their times: {@code UPCOMING → ACTIVE} at
 * {@code start_time}, {@code ACTIVE → CLOSED} at {@code end_time}, and announces each change on
 * {@code /topic/contest/{id}} ({@code CONTEST_STATUS_CHANGED}).
 *
 * <p>Nothing is held in memory: each sweep compares the column with the clock, so a restarted server
 * catches up on whatever it missed. The rules that must be exact (submitting, editing, registering, what the
 * API returns) read the times themselves and never wait for this sweep.
 *
 * <p>Disable with {@code app.contest.scheduler.enabled=false}.
 */
@Component
@ConditionalOnProperty(prefix = "app.contest.scheduler", name = "enabled", havingValue = "true", matchIfMissing = true)
public class ContestStatusScheduler {

    private static final Logger log = LoggerFactory.getLogger(ContestStatusScheduler.class);

    private final ContestRepository contests;
    private final ContestStatusTransitioner transitioner;
    private final Clock clock;

    @Autowired
    public ContestStatusScheduler(ContestRepository contests, ContestStatusTransitioner transitioner) {
        this(contests, transitioner, Clock.systemUTC());
    }

    ContestStatusScheduler(ContestRepository contests, ContestStatusTransitioner transitioner, Clock clock) {
        this.contests = contests;
        this.transitioner = transitioner;
        this.clock = clock;
    }

    @Scheduled(
            fixedDelayString = "${app.contest.sweep-interval-ms:1000}",
            initialDelayString = "${app.contest.initial-delay-ms:5000}"
    )
    public void sweep() {
        try {
            advanceAll();
        } catch (RuntimeException ex) {
            log.warn("Contest status sweep failed; retrying on next tick", ex);
        }
    }

    /** @return how many status changes this call made */
    int advanceAll() {
        Instant now = clock.instant();
        int changes = 0;
        for (Long contestId : contests.findIdsBehindClock(now)) {
            try {
                // One transaction per contest: one failing contest never blocks the others.
                changes += transitioner.advance(contestId, now);
            } catch (RuntimeException ex) {
                log.warn("Could not update the status of contest {}", contestId, ex);
            }
        }
        if (changes > 0) {
            log.info("Contest sweep: {} status change(s)", changes);
        }
        return changes;
    }
}
