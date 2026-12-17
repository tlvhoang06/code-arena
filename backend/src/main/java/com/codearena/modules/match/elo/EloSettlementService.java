package com.codearena.modules.match.elo;

import com.codearena.modules.match.elo.port.PlayerRatingStore;
import com.codearena.modules.match.elo.port.PlayerRatingStore.GameResult;
import com.codearena.modules.match.elo.port.PlayerRatingStore.PlayerRatings;
import com.codearena.modules.match.engine.port.EloSettlementPort;
import com.codearena.modules.match.entity.EloHistory;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.exception.MatchExceptions;
import com.codearena.modules.match.repository.EloHistoryRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * ELO update of a ranked match (Task #20, NFR-06, PR-02, TC-04, TC-05). Called by
 * {@link com.codearena.modules.match.engine.MatchFinalizer} through {@link EloSettlementPort}.
 *
 * <p><b>One transaction.</b> {@code Propagation.MANDATORY}: this service never opens a transaction of its own,
 * it refuses to run outside the one in which the finalizer has already locked the {@code matches} row
 * ({@code PESSIMISTIC_WRITE}) and set it to FINISHED. The rating updates, both {@code elo_history} rows,
 * {@code player_*_elo_after} and {@code elo_applied = true} therefore commit together with the result of the
 * match, or not at all. Nothing here touches the network or STOMP; {@code MATCH_FINISHED} with the returned
 * changes is sent after commit.
 *
 * <p><b>Idempotency, in layers.</b>
 * <ol>
 *   <li>The finalizer reads the status <i>after</i> locking the row: a match that is already
 *       FINISHED/CANCELLED never reaches this class (internal callers do nothing, the ADMIN endpoint gets
 *       {@code 400 "Match already completed"}, TC-05). That is the main check.</li>
 *   <li>{@code matches.elo_applied} and existing {@code elo_history} rows of the match: should the data ever
 *       say the ELO is already applied, this class throws the same 400 and the whole transaction, including
 *       the FINISHED status, is rolled back.</li>
 *   <li>{@code UNIQUE (user_id, match_id)} of {@code elo_history}: the database's last line of defence,
 *       also turned into the 400.</li>
 * </ol>
 *
 * <p><b>Ratings.</b> The formula uses the ratings read under the {@code users} row locks, not the
 * {@code player_*_elo_before} snapshot of the match: the new rating must be computed from the value actually
 * stored. A player has at most one active match, so the two are normally equal.
 *
 * <p>Retrying a deadlock or a lost connection is done around the whole transaction, by
 * {@link com.codearena.modules.match.engine.TransientFailureRetry}: inside a failed transaction nothing can be
 * retried.
 */
@Service
public class EloSettlementService implements EloSettlementPort {

    private static final Logger log = LoggerFactory.getLogger(EloSettlementService.class);

    private final PlayerRatingStore ratingStore;
    private final EloHistoryRepository eloHistoryRepository;

    public EloSettlementService(PlayerRatingStore ratingStore, EloHistoryRepository eloHistoryRepository) {
        this.ratingStore = ratingStore;
        this.eloHistoryRepository = eloHistoryRepository;
    }

    /**
     * @return the ELO change of both players, or {@code null} for an unranked match (Practice and unranked
     *         Private Room never change ELO; the finalizer does not call this for them anyway)
     * @throws com.codearena.common.api.ApiException 400 {@code "Match already completed"} if the ELO of this
     *         match was already applied (never retried)
     * @throws IllegalStateException if the match is not FINISHED with a win/draw/forfeit outcome
     */
    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public EloSettlement settle(Match match) {
        if (!match.isRanked()) {
            return null;
        }
        if (match.getStatus() != MatchStatus.FINISHED || match.getOutcome() == null) {
            throw new IllegalStateException("Match " + match.getId() + " must be FINISHED with an outcome before"
                    + " its ELO is applied (status " + match.getStatus() + ")");
        }
        if (match.isEloApplied() || eloHistoryRepository.existsByMatchId(match.getId())) {
            log.error("ELO of match {} is already applied although the match was still running; "
                    + "rolling back its finish", match.getId());
            throw MatchExceptions.alreadyCompleted();
        }

        long playerA = match.getPlayerAId();
        long playerB = match.getPlayerBId();
        PlayerRatings ratings = ratingStore.lockRatings(playerA, playerB);
        warnIfRatingMoved(match, ratings);

        EloSettlement settlement = EloCalculator.settle(ratings.playerA(), ratings.playerB(), match.getOutcome());
        double scoreA = EloCalculator.scoreOfPlayerA(match.getOutcome());
        ratingStore.applyResult(playerA, settlement.playerA().eloAfter(), GameResult.ofScore(scoreA),
                match.getEndedAt());
        ratingStore.applyResult(playerB, settlement.playerB().eloAfter(), GameResult.ofScore(1.0 - scoreA),
                match.getEndedAt());

        try {
            eloHistoryRepository.saveAllAndFlush(List.of(
                    historyRow(playerA, match, settlement.playerA()),
                    historyRow(playerB, match, settlement.playerB())));
        } catch (DataIntegrityViolationException ex) {
            // uq_elo_history_user_match: a concurrent settlement got there first.
            log.error("elo_history already holds rows for match {}; rolling back its finish", match.getId(), ex);
            throw MatchExceptions.alreadyCompleted();
        }

        match.recordEloSettlement(settlement.playerA().eloAfter(), settlement.playerB().eloAfter());
        log.info("ELO of match {} applied: player {} {} -> {} ({}), player {} {} -> {} ({})", match.getId(),
                playerA, settlement.playerA().eloBefore(), settlement.playerA().eloAfter(),
                signed(settlement.playerA().eloDelta()),
                playerB, settlement.playerB().eloBefore(), settlement.playerB().eloAfter(),
                signed(settlement.playerB().eloDelta()));
        return settlement;
    }

    private static EloHistory historyRow(long userId, Match match, PlayerEloChange change) {
        return EloHistory.of(userId, match.getId(), change.eloBefore(), change.eloAfter(), match.getEndedAt());
    }

    private static void warnIfRatingMoved(Match match, PlayerRatings ratings) {
        if (ratings.playerA() != match.getPlayerAEloBefore() || ratings.playerB() != match.getPlayerBEloBefore()) {
            log.warn("Ratings of match {} changed since it was created ({}/{} -> {}/{}); using the stored ones",
                    match.getId(), match.getPlayerAEloBefore(), match.getPlayerBEloBefore(),
                    ratings.playerA(), ratings.playerB());
        }
    }

    private static String signed(int delta) {
        return delta > 0 ? "+" + delta : Integer.toString(delta);
    }
}
