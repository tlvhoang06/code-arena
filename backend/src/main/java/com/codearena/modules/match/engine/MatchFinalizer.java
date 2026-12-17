package com.codearena.modules.match.engine;

import com.codearena.common.api.ApiException;
import com.codearena.modules.match.engine.dto.FinishResponse;
import com.codearena.modules.match.engine.dto.MatchTopicPayloads;
import com.codearena.modules.match.engine.event.MatchTopicMessage;
import com.codearena.modules.match.engine.port.EloSettlementPort;
import com.codearena.modules.match.engine.port.EloSettlementPort.EloSettlement;
import com.codearena.modules.match.engine.port.MatchSubmissionLedger;
import com.codearena.modules.match.engine.port.MatchSubmissionRecord;
import com.codearena.modules.match.engine.port.TurnBasedPort;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.exception.MatchExceptions;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.PrivateRoomRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.List;

/**
 * The only place where a match reaches a terminal status (FINISHED or CANCELLED).
 *
 * <p><b>Exactly once.</b> AC, time over, disconnect and tab-leave can all try to end the same match at the
 * same moment (from HTTP threads, the submission callback and the scheduler). Every method here runs in
 * one transaction that first takes the row lock on {@code matches} ({@code SELECT ... FOR UPDATE}) and
 * only then reads the status. The second caller blocks on the lock, then sees FINISHED/CANCELLED and does
 * nothing (internal callers) or gets {@code 400 "Match already completed"} (admin endpoint, TC-05).
 *
 * <p><b>Decide under the lock.</b> {@link #settle} recomputes the {@link MatchArbiter} decision after the
 * lock is taken, with fresh submissions, instead of trusting a decision computed before: a verdict may
 * have arrived in between.
 *
 * <p><b>Turn-based (Task #27).</b> A TURN_BASED match is decided by the {@link TurnBasedPort} instead of
 * {@link MatchArbiter}, under the same lock and in the same transaction: a turn change and the end of the match
 * can never interleave with another event on the match.
 *
 * <p><b>After commit only.</b> {@code MATCH_FINISHED}/{@code MATCH_CANCELLED} are published as
 * {@link MatchTopicMessage}s, which {@link MatchTopicPublisher} sends after commit.
 *
 * <p>Lock order: {@code matches} row first, then its {@code private_rooms} row. Code that locks both must use
 * the same order to avoid deadlocks. Starting a room's match (Task #21) locks the room and then only
 * <i>inserts</i> a new {@code matches} row, which no other transaction can hold yet.
 */
@Service
public class MatchFinalizer {

    private final MatchRepository matchRepository;
    private final PrivateRoomRepository privateRoomRepository;
    private final MatchSubmissionLedger submissionLedger;
    private final MatchPresenceTracker presenceTracker;
    private final ObjectProvider<EloSettlementPort> eloSettlement;
    private final TurnBasedPort turnBased;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;

    @Autowired
    public MatchFinalizer(
            MatchRepository matchRepository,
            PrivateRoomRepository privateRoomRepository,
            MatchSubmissionLedger submissionLedger,
            MatchPresenceTracker presenceTracker,
            ObjectProvider<EloSettlementPort> eloSettlement,
            TurnBasedPort turnBased,
            ApplicationEventPublisher eventPublisher
    ) {
        this(matchRepository, privateRoomRepository, submissionLedger, presenceTracker, eloSettlement, turnBased,
                eventPublisher, Clock.systemUTC());
    }

    MatchFinalizer(
            MatchRepository matchRepository,
            PrivateRoomRepository privateRoomRepository,
            MatchSubmissionLedger submissionLedger,
            MatchPresenceTracker presenceTracker,
            ObjectProvider<EloSettlementPort> eloSettlement,
            TurnBasedPort turnBased,
            ApplicationEventPublisher eventPublisher,
            Clock clock
    ) {
        this.matchRepository = matchRepository;
        this.privateRoomRepository = privateRoomRepository;
        this.submissionLedger = submissionLedger;
        this.presenceTracker = presenceTracker;
        this.eloSettlement = eloSettlement;
        this.turnBased = turnBased;
        this.eventPublisher = eventPublisher;
        this.clock = clock;
    }

    /**
     * Decides an IN_PROGRESS match and finishes it if a result is known; for a TURN_BASED match this also
     * moves to the next turn when the current one is over. Safe to call any number of times and concurrently:
     * a match that is missing, not started or already completed is left untouched.
     *
     * @return the decision taken under the lock; {@link MatchDecision#keepPlaying()} when the match is not
     *         IN_PROGRESS
     */
    @Transactional
    public MatchDecision settle(long matchId) {
        Match match = matchRepository.findByIdForUpdate(matchId).orElse(null);
        if (match == null || match.getStatus() != MatchStatus.IN_PROGRESS) {
            return MatchDecision.keepPlaying();
        }
        Instant now = clock.instant();
        List<MatchSubmissionRecord> submissions = submissionLedger.findByMatch(matchId);
        ForfeitDeadline deadlineA = presenceTracker.forfeitDeadline(match, match.getPlayerAId());
        ForfeitDeadline deadlineB = presenceTracker.forfeitDeadline(match, match.getPlayerBId());
        MatchDecision decision = match.isTurnBased()
                ? turnBased.advance(match, submissions, deadlineA, deadlineB, now)
                : MatchArbiter.decide(match, submissions, deadlineA, deadlineB, now);
        if (decision.isFinish()) {
            complete(match, decision.outcome(), decision.reason(), now);
        }
        return decision;
    }

    /**
     * ADMIN-only manual finish (api-contract 7.2.5, testing/operations). Guard order: missing → 404,
     * FINISHED/CANCELLED → 400 {@code "Match already completed"} (TC-05), not started yet → 409. The status
     * is read after the row lock, so a concurrent automatic finish is seen and reported as 400.
     */
    @Transactional
    public FinishResponse finishByAdmin(long matchId, MatchOutcome outcome, MatchFinishReason reason) {
        if (outcome == MatchOutcome.CANCELLED) {
            throw ApiException.badRequest("outcome CANCELLED cannot finish a match");
        }
        Match match = matchRepository.findByIdForUpdate(matchId).orElseThrow(MatchExceptions::notFound);
        if (match.isCompleted()) {
            throw MatchExceptions.alreadyCompleted();
        }
        if (match.getStatus() != MatchStatus.IN_PROGRESS) {
            throw new MatchConflictException("Match has not started yet");
        }
        EloSettlement elo = complete(match, outcome, reason, clock.instant());
        return FinishResponse.of(match, elo);
    }

    /**
     * Cancels a READY match whose Ready Check deadline ({@code ready_deadline_at}) has passed. No ELO change.
     *
     * @return {@code true} if this call cancelled it; {@code false} if it was already started/cancelled or
     *         the deadline is not over yet
     */
    @Transactional
    public boolean cancelExpiredReadyCheck(long matchId) {
        Match match = matchRepository.findByIdForUpdate(matchId).orElse(null);
        if (match == null || match.getStatus() != MatchStatus.READY) {
            return false;
        }
        Instant now = clock.instant();
        if (match.getReadyDeadlineAt() != null && now.isBefore(match.getReadyDeadlineAt())) {
            return false;
        }
        cancel(match, MatchCancelReason.READY_TIMEOUT, now);
        return true;
    }

    /**
     * Cancels a match the caller has already locked (same transaction). Used by the Ready Check timeout and
     * by the start of a match for which no problem can be found.
     */
    void cancel(Match match, MatchCancelReason reason, Instant now) {
        match.cancel(now);
        closeOpenTurn(match, now);
        releasePrivateRoom(match, now);
        presenceTracker.forget(match.getId());
        eventPublisher.publishEvent(new MatchTopicMessage(match.getId(), MatchTopicPayloads.MATCH_CANCELLED,
                new MatchTopicPayloads.MatchCancelled(match.getId(), match.getStatus(), match.getOutcome(), reason)));
    }

    /**
     * IN_PROGRESS → FINISHED on a locked match: result, ELO (ranked only, same transaction), private room
     * status, then {@code MATCH_FINISHED} after commit.
     */
    private EloSettlement complete(Match match, MatchOutcome outcome, MatchFinishReason reason, Instant now) {
        match.finish(outcome, now);
        closeOpenTurn(match, now);

        EloSettlement elo = null;
        if (match.isRanked()) {
            EloSettlementPort settlement = eloSettlement.getIfAvailable();
            if (settlement != null) {
                elo = settlement.settle(match);
            }
        }

        releasePrivateRoom(match, now);

        presenceTracker.forget(match.getId());
        eventPublisher.publishEvent(new MatchTopicMessage(match.getId(), MatchTopicPayloads.MATCH_FINISHED,
                new MatchTopicPayloads.MatchFinished(match.getId(), match.getStatus(), match.getOutcome(),
                        match.getWinnerId(), reason, elo)));
        return elo;
    }

    /** A TURN_BASED match that ends keeps no ACTIVE turn (no-op if {@link TurnBasedPort#advance} closed it). */
    private void closeOpenTurn(Match match, Instant now) {
        if (match.isTurnBased()) {
            turnBased.closeOpenTurn(match, now);
        }
    }

    /**
     * The match of a Private Room ended (finished or cancelled): its room goes IN_PROGRESS → FINISHED in the
     * same transaction (Task #21). Without this, a room stuck IN_PROGRESS would keep both players "busy"
     * forever (no queue, no new room). Lock order: the caller already holds the {@code matches} row; the room
     * row is only locked by the UPDATE at flush time, i.e. {@code matches} → {@code private_rooms}.
     */
    private void releasePrivateRoom(Match match, Instant now) {
        if (match.getPrivateRoomId() != null) {
            privateRoomRepository.findById(match.getPrivateRoomId())
                    .ifPresent(room -> room.finishMatch(now));
        }
    }
}
