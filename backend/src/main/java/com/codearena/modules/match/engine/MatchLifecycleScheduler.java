package com.codearena.modules.match.engine;

import com.codearena.modules.match.engine.dto.MatchTopicPayloads;
import com.codearena.modules.match.engine.event.MatchTopicMessage;
import com.codearena.modules.match.engine.port.MatchSubmissionLedger;
import com.codearena.modules.match.engine.port.MatchSubmissionRecord;
import com.codearena.modules.match.engine.port.TurnBasedPort;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.repository.MatchRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Server clock of the match lifecycle. Every second ({@code fixedDelay}, never overlapping itself):
 * <ol>
 *   <li>cancels READY matches whose Ready Check deadline ({@code ready_deadline_at}) is over;</li>
 *   <li>for each IN_PROGRESS match: announces players silent for 30s ({@code OPPONENT_DISCONNECTED}) and
 *       finishes the match when {@link MatchArbiter} says so (time over, forfeit, an AC whose judge wait
 *       is over, or a verdict whose callback was missed); a TURN_BASED match also moves to its next turn when
 *       the current one is over (Task #27, decided by the {@link TurnBasedPort}).</li>
 * </ol>
 *
 * <p><b>Restart-safe.</b> Nothing lives in a {@code ScheduledFuture}: every deadline is recomputed from
 * the DB ({@code ready_deadline_at}, {@code started_at + duration_seconds}, submissions), so a restarted
 * backend picks up exactly where it stopped instead of leaving matches stuck.
 *
 * <p><b>Cheap when nothing happens.</b> The decision is first computed without any lock, from one query
 * for the running matches and one for all their submissions. Only a match that must end goes through
 * {@link MatchFinalizer#settle}, which locks its row, recomputes and finishes it (or changes its turn) in its
 * own transaction: one failing match never blocks the others.
 *
 * <p>Disable with {@code app.match.scheduler.enabled=false}.
 */
@Component
@ConditionalOnProperty(prefix = "app.match.scheduler", name = "enabled", havingValue = "true", matchIfMissing = true)
public class MatchLifecycleScheduler {

    private static final Logger log = LoggerFactory.getLogger(MatchLifecycleScheduler.class);

    private final MatchRepository matchRepository;
    private final MatchSubmissionLedger submissionLedger;
    private final MatchFinalizer matchFinalizer;
    private final TransientFailureRetry retry;
    private final MatchPresenceTracker presenceTracker;
    private final TurnBasedPort turnBased;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;

    @Autowired
    public MatchLifecycleScheduler(
            MatchRepository matchRepository,
            MatchSubmissionLedger submissionLedger,
            MatchFinalizer matchFinalizer,
            TransientFailureRetry retry,
            MatchPresenceTracker presenceTracker,
            TurnBasedPort turnBased,
            ApplicationEventPublisher eventPublisher
    ) {
        this(matchRepository, submissionLedger, matchFinalizer, retry, presenceTracker, turnBased, eventPublisher,
                Clock.systemUTC());
    }

    MatchLifecycleScheduler(
            MatchRepository matchRepository,
            MatchSubmissionLedger submissionLedger,
            MatchFinalizer matchFinalizer,
            TransientFailureRetry retry,
            MatchPresenceTracker presenceTracker,
            TurnBasedPort turnBased,
            ApplicationEventPublisher eventPublisher,
            Clock clock
    ) {
        this.matchRepository = matchRepository;
        this.submissionLedger = submissionLedger;
        this.matchFinalizer = matchFinalizer;
        this.retry = retry;
        this.presenceTracker = presenceTracker;
        this.turnBased = turnBased;
        this.eventPublisher = eventPublisher;
        this.clock = clock;
    }

    @Scheduled(
            fixedDelayString = "${app.match.sweep-interval-ms:1000}",
            initialDelayString = "${app.match.initial-delay-ms:5000}"
    )
    public void sweep() {
        try {
            cancelExpiredReadyChecks();
        } catch (RuntimeException ex) {
            log.warn("Ready Check expiry sweep failed; retrying on next tick", ex);
        }
        try {
            settleRunningMatches();
        } catch (RuntimeException ex) {
            log.warn("Running match sweep failed; retrying on next tick", ex);
        }
    }

    /** @return how many matches this call cancelled */
    int cancelExpiredReadyChecks() {
        int cancelled = 0;
        for (Long matchId : matchRepository.findExpiredReadyCheckIds(clock.instant())) {
            try {
                if (matchFinalizer.cancelExpiredReadyCheck(matchId)) {
                    cancelled++;
                }
            } catch (RuntimeException ex) {
                log.warn("Could not cancel the expired Ready Check of match {}", matchId, ex);
            }
        }
        if (cancelled > 0) {
            log.info("Match sweep: {} Ready Check(s) expired, match(es) cancelled", cancelled);
        }
        return cancelled;
    }

    /** @return how many matches this call finished (turn changes of TURN_BASED matches are not counted) */
    int settleRunningMatches() {
        List<Match> running = matchRepository.findByStatusOrderByIdAsc(MatchStatus.IN_PROGRESS);
        if (running.isEmpty()) {
            return 0;
        }
        Map<Long, List<MatchSubmissionRecord>> submissions =
                submissionLedger.findByMatches(running.stream().map(Match::getId).toList());
        Instant now = clock.instant();

        int finished = 0;
        int turnsChanged = 0;
        for (Match match : running) {
            try {
                announceSilentPlayers(match, now);
                if (!preview(match, submissions.getOrDefault(match.getId(), List.of()), now).changesMatch()) {
                    continue;
                }
                MatchDecision applied = settle(match.getId());
                if (applied.isFinish()) {
                    finished++;
                } else if (applied.kind() == MatchDecision.Kind.NEXT_TURN) {
                    turnsChanged++;
                }
            } catch (RuntimeException ex) {
                log.warn("Could not settle match {}; retrying on next tick", match.getId(), ex);
            }
        }
        if (finished > 0 || turnsChanged > 0) {
            log.info("Match sweep: {} match(es) finished, {} turn(s) changed", finished, turnsChanged);
        }
        return finished;
    }

    /** Lock-free decision, recomputed under the lock by {@link MatchFinalizer#settle} when it changes the match. */
    private MatchDecision preview(Match match, List<MatchSubmissionRecord> submissions, Instant now) {
        ForfeitDeadline deadlineA = presenceTracker.forfeitDeadline(match, match.getPlayerAId());
        ForfeitDeadline deadlineB = presenceTracker.forfeitDeadline(match, match.getPlayerBId());
        return match.isTurnBased()
                ? turnBased.preview(match, submissions, deadlineA, deadlineB, now)
                : MatchArbiter.decide(match, submissions, deadlineA, deadlineB, now);
    }

    /** Finishes (and applies the ELO of) one match, retrying temporary database failures. */
    private MatchDecision settle(long matchId) {
        return retry.execute("settle match " + matchId, () -> matchFinalizer.settle(matchId));
    }

    private void announceSilentPlayers(Match match, Instant now) {
        for (long playerId : new long[]{match.getPlayerAId(), match.getPlayerBId()}) {
            if (presenceTracker.shouldAnnounceDisconnect(match, playerId, now)) {
                eventPublisher.publishEvent(new MatchTopicMessage(match.getId(),
                        MatchTopicPayloads.OPPONENT_DISCONNECTED,
                        new MatchTopicPayloads.OpponentDisconnected(
                                match.getId(), playerId, presenceTracker.lastSeen(match, playerId))));
            }
        }
    }
}
