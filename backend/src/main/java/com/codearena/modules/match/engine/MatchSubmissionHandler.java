package com.codearena.modules.match.engine;

import com.codearena.modules.match.engine.dto.MatchTopicPayloads;
import com.codearena.modules.match.engine.event.MatchTopicMessage;
import com.codearena.modules.match.engine.port.MatchSubmissionLedger;
import com.codearena.modules.match.engine.port.TurnBasedPort;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.exception.MatchExceptions;
import com.codearena.modules.match.repository.MatchRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;

/**
 * Implementation of {@link MatchSubmissionGateway}.
 */
@Service
public class MatchSubmissionHandler implements MatchSubmissionGateway {

    static final String MATCH_TIME_OVER = "Match time is over";

    private static final Logger log = LoggerFactory.getLogger(MatchSubmissionHandler.class);

    private final MatchRepository matchRepository;
    private final MatchSubmissionLedger submissionLedger;
    private final MatchFinalizer matchFinalizer;
    private final TransientFailureRetry retry;
    private final TurnBasedPort turnBased;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;

    @Autowired
    public MatchSubmissionHandler(
            MatchRepository matchRepository,
            MatchSubmissionLedger submissionLedger,
            MatchFinalizer matchFinalizer,
            TransientFailureRetry retry,
            TurnBasedPort turnBased,
            ApplicationEventPublisher eventPublisher
    ) {
        this(matchRepository, submissionLedger, matchFinalizer, retry, turnBased, eventPublisher, Clock.systemUTC());
    }

    MatchSubmissionHandler(
            MatchRepository matchRepository,
            MatchSubmissionLedger submissionLedger,
            MatchFinalizer matchFinalizer,
            TransientFailureRetry retry,
            TurnBasedPort turnBased,
            ApplicationEventPublisher eventPublisher,
            Clock clock
    ) {
        this.matchRepository = matchRepository;
        this.submissionLedger = submissionLedger;
        this.matchFinalizer = matchFinalizer;
        this.retry = retry;
        this.turnBased = turnBased;
        this.eventPublisher = eventPublisher;
        this.clock = clock;
    }

    @Override
    @Transactional(readOnly = true)
    public long requireSubmittableProblem(long matchId, long userId) {
        Match match = matchRepository.findById(matchId).orElseThrow(MatchExceptions::notFound);
        if (!match.involves(userId)) {
            throw MatchExceptions.notParticipant();
        }
        if (match.getStatus() != MatchStatus.IN_PROGRESS || match.getProblemId() == null) {
            throw new MatchConflictException(MatchLifecycleService.NOT_IN_PROGRESS);
        }
        Instant now = clock.instant();
        if (match.isTurnBased()) {
            // The clock of a TURN_BASED match is the deadline of the current turn, not serverEndTime (Task #27).
            turnBased.requireTurnOf(match, userId, now);
        } else if (!now.isBefore(match.serverEndTime())) {
            // A submission made after the end does not count (MatchArbiter); refuse it up front.
            throw new MatchConflictException(MATCH_TIME_OVER);
        }
        return match.getProblemId();
    }

    @Override
    public void onSubmissionCreated(long matchId, long userId) {
        try {
            long count = submissionLedger.findByMatch(matchId).stream()
                    .filter(submission -> submission.userId() == userId)
                    .count();
            eventPublisher.publishEvent(new MatchTopicMessage(matchId, MatchTopicPayloads.OPPONENT_SUBMITTED,
                    new MatchTopicPayloads.OpponentSubmitted(matchId, userId, count)));
        } catch (RuntimeException ex) {
            // Only a notification: the submission itself is already stored and will be judged.
            log.warn("Could not announce the submission of user {} in match {}", userId, matchId, ex);
        }
    }

    @Override
    public void onSubmissionJudged(long matchId) {
        try {
            // New transaction per attempt: correct even when called from an after-commit callback.
            retry.execute("settle match " + matchId, () -> matchFinalizer.settle(matchId));
        } catch (RuntimeException ex) {
            log.warn("Could not settle match {} after a verdict; the scheduler retries", matchId, ex);
        }
    }
}
