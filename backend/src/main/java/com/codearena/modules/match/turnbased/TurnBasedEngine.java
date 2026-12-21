package com.codearena.modules.match.turnbased;

import com.codearena.modules.match.engine.ForfeitDeadline;
import com.codearena.modules.match.engine.MatchDecision;
import com.codearena.modules.match.engine.dto.MatchTopicPayloads;
import com.codearena.modules.match.engine.event.MatchTopicMessage;
import com.codearena.modules.match.engine.port.MatchSubmissionLedger;
import com.codearena.modules.match.engine.port.MatchSubmissionRecord;
import com.codearena.modules.match.engine.port.TurnBasedPort;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.MatchTurn;
import com.codearena.modules.match.entity.MatchTurnStatus;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.repository.MatchTurnRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.function.BooleanSupplier;

/**
 * Turn engine of TURN_BASED matches (Task #27, FR-11, GĐ-04, api-contract 7.4): the only code that writes
 * {@code match_turns}.
 *
 * <p><b>Server is the source of truth.</b> Whose turn it is and until when is stored in {@code match_turns}
 * ({@code player_id}, {@code deadline_at}); the frontend only enables/disables its Submit button, and
 * {@link #requireTurnOf} refuses a submission on the wrong turn with 409 whatever the client shows.
 *
 * <p><b>Exactly once.</b> Turns are only opened and closed while the caller holds the row lock of the match
 * ({@code MatchFinalizer} for {@link #advance}/{@link #closeOpenTurn}, the room start for {@link #openFirstTurn},
 * which inserts the match in the same transaction). Two events at the same moment (a verdict and the deadline
 * sweep) are serialized on that lock: the second one sees the turn already closed and does nothing. The
 * {@code UNIQUE (match_id, turn_number)} constraint is the last guard against a second turn with the same number.
 *
 * <p><b>Restart-safe.</b> Nothing is scheduled in memory: the scheduler of Task #19 asks {@link #preview} every
 * second and the deadline comes from the DB. A turn whose deadline passed while the backend was down is closed
 * at its stored deadline and the next one starts at the actual time, so the next player still gets a full turn.
 *
 * <p><b>After commit only.</b> {@code TURN_CHANGED} is published as a {@link MatchTopicMessage}, pushed after
 * commit by {@code MatchTopicPublisher}; no network or STOMP call happens inside the transaction.
 */
@Service
public class TurnBasedEngine implements TurnBasedPort {

    static final String NO_ACTIVE_TURN = "Match has no active turn";
    static final String NOT_YOUR_TURN = "It is not your turn";
    static final String TURN_OVER = "Your turn is over";
    static final String ALREADY_SUBMITTED = "You already submitted in this turn";

    private static final Logger log = LoggerFactory.getLogger(TurnBasedEngine.class);

    private final MatchTurnRepository turnRepository;
    private final MatchSubmissionLedger submissionLedger;
    private final ApplicationEventPublisher eventPublisher;
    private final BooleanSupplier playerAStarts;

    @Autowired
    public TurnBasedEngine(
            MatchTurnRepository turnRepository,
            MatchSubmissionLedger submissionLedger,
            ApplicationEventPublisher eventPublisher
    ) {
        this(turnRepository, submissionLedger, eventPublisher, new SecureRandom()::nextBoolean);
    }

    /** @param playerAStarts coin flip for the first turn ({@code true} → player A starts) */
    TurnBasedEngine(
            MatchTurnRepository turnRepository,
            MatchSubmissionLedger submissionLedger,
            ApplicationEventPublisher eventPublisher,
            BooleanSupplier playerAStarts
    ) {
        this.turnRepository = turnRepository;
        this.submissionLedger = submissionLedger;
        this.eventPublisher = eventPublisher;
        this.playerAStarts = playerAStarts;
    }

    /**
     * Opens turn 1 of a match that just started (room start, same transaction as the match insert): its player is
     * drawn at random, the turn lasts {@link TurnBasedRules#TURN_DURATION} from {@code now}, and
     * {@code TURN_CHANGED} ({@code previousTurnStatus = null}) is published after commit.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public MatchTurn openFirstTurn(Match match, Instant now) {
        if (!match.isTurnBased() || match.getStatus() != MatchStatus.IN_PROGRESS || match.getId() == null) {
            throw new IllegalArgumentException("Turn 1 is opened for a saved IN_PROGRESS TURN_BASED match");
        }
        if (!turnRepository.findByMatchIdOrderByTurnNumberAsc(match.getId()).isEmpty()) {
            throw new IllegalStateException("Match " + match.getId() + " already has turns");
        }
        long firstPlayer = playerAStarts.getAsBoolean() ? match.getPlayerAId() : match.getPlayerBId();
        return openTurn(match, 1, firstPlayer, now, null, TurnHistory.of(List.of()));
    }

    @Override
    @Transactional(readOnly = true)
    public MatchDecision preview(Match match, List<MatchSubmissionRecord> submissions,
                                 ForfeitDeadline deadlineA, ForfeitDeadline deadlineB, Instant now) {
        TurnHistory history = TurnHistory.of(turnRepository.findByMatchIdOrderByTurnNumberAsc(match.getId()));
        return TurnReferee.decide(match, history, submissions, deadlineA, deadlineB, now).toMatchDecision();
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public MatchDecision advance(Match lockedMatch, List<MatchSubmissionRecord> submissions,
                                 ForfeitDeadline deadlineA, ForfeitDeadline deadlineB, Instant now) {
        TurnHistory history = TurnHistory.of(turnRepository.findByMatchIdOrderByTurnNumberAsc(lockedMatch.getId()));
        Optional<MatchTurn> current = history.active();
        if (current.isEmpty()) {
            // Cannot happen through the API (turn 1 is created with the match, a turn closes with the next one
            // opened or the match finished, all in one transaction); left to the admin finish if it ever does.
            log.warn("TURN_BASED match {} is IN_PROGRESS without an active turn", lockedMatch.getId());
            return MatchDecision.keepPlaying();
        }
        TurnDecision decision = TurnReferee.decide(lockedMatch, history, submissions, deadlineA, deadlineB, now);
        if (decision.closesTurn()) {
            MatchTurn turn = current.get();
            turn.close(decision.closeAs(), decision.closedAt());
            if (decision.kind() == MatchDecision.Kind.NEXT_TURN) {
                openTurn(lockedMatch, turn.getTurnNumber() + 1, lockedMatch.opponentOf(turn.getPlayerId()), now,
                        turn.getStatus(), history);
            }
        }
        return decision.toMatchDecision();
    }

    /**
     * Closes the ACTIVE turn of a match ended outside the turn rules (admin finish, cancel): SUBMITTED if its
     * player submitted in it, SKIPPED otherwise, at {@code now}.
     */
    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public void closeOpenTurn(Match lockedMatch, Instant now) {
        TurnHistory history = TurnHistory.of(turnRepository.findByMatchIdOrderByTurnNumberAsc(lockedMatch.getId()));
        history.active().ifPresent(turn -> {
            boolean submitted = !TurnReferee.submissionsOf(turn, submissionLedger.findByMatch(lockedMatch.getId()))
                    .isEmpty();
            turn.close(submitted ? MatchTurnStatus.SUBMITTED : MatchTurnStatus.SKIPPED, now);
        });
    }

    /**
     * Guards of {@code POST /api/submissions} in a TURN_BASED match (api-contract 6.1, 7.4): the caller's turn
     * (409 {@value #NOT_YOUR_TURN}), before its deadline (409 {@value #TURN_OVER}), with no submission of that
     * turn yet other than SYSTEM_ERRORs (409 {@value #ALREADY_SUBMITTED}).
     *
     * <p>This check runs without the match lock, before the submission module stores the submission. If a turn
     * changes between the check and the insert, the submission is outside its player's turn and the referee
     * ignores it; two submissions racing in the same turn are both stored and the earlier one decides.
     */
    @Override
    @Transactional(readOnly = true)
    public void requireTurnOf(Match match, long userId, Instant now) {
        TurnHistory history = TurnHistory.of(turnRepository.findByMatchIdOrderByTurnNumberAsc(match.getId()));
        MatchTurn turn = history.active().orElseThrow(() -> new MatchConflictException(NO_ACTIVE_TURN));
        if (turn.getPlayerId() != userId) {
            throw new MatchConflictException(NOT_YOUR_TURN);
        }
        if (!now.isBefore(turn.getDeadlineAt())) {
            throw new MatchConflictException(TURN_OVER);
        }
        boolean alreadySubmitted = TurnReferee.submissionsOf(turn, submissionLedger.findByMatch(match.getId()))
                .stream()
                .anyMatch(submission -> submission.state() != MatchSubmissionRecord.JudgeState.SYSTEM_ERROR);
        if (alreadySubmitted) {
            throw new MatchConflictException(ALREADY_SUBMITTED);
        }
    }

    private MatchTurn openTurn(Match match, int turnNumber, long playerId, Instant now,
                               MatchTurnStatus previousTurnStatus, TurnHistory history) {
        MatchTurn turn = turnRepository.save(
                MatchTurn.open(match.getId(), turnNumber, playerId, now, TurnBasedRules.TURN_DURATION));
        eventPublisher.publishEvent(new MatchTopicMessage(match.getId(), MatchTopicPayloads.TURN_CHANGED,
                new MatchTopicPayloads.TurnChanged(match.getId(), turnNumber, playerId, turn.getStartedAt(),
                        turn.getDeadlineAt(), previousTurnStatus,
                        history.consecutiveSkips(match.getPlayerAId()),
                        history.consecutiveSkips(match.getPlayerBId()))));
        return turn;
    }
}
