package com.codearena.modules.match.engine.port;

import com.codearena.modules.match.entity.Match;

/**
 * Hook for the ELO update of a ranked match (Task #20, NFR-06).
 *
 * <p>Called by the match engine <b>inside</b> the transaction that finishes the match, after the
 * {@code matches} row has been locked and set to FINISHED with its outcome, and only when
 * {@code match.isRanked()}. The implementation must do all of its work in that same transaction (users'
 * ELO and win/loss/draw counters, the two {@code elo_history} rows, {@code player_*_elo_after} and
 * {@code elo_applied = true}) and must not call the network or STOMP: the engine broadcasts
 * {@code MATCH_FINISHED} with the returned changes after commit.
 *
 * <p>Implemented by {@link com.codearena.modules.match.elo.EloSettlementService}. The engine looks the bean up
 * lazily, so the lifecycle still works (ranked matches finish with {@code elo_applied = false} and
 * {@code eloChanges = null}) in a context that has no implementation, such as a sliced test.
 */
public interface EloSettlementPort {

    EloSettlement settle(Match match);

    /** ELO before/after/delta of both players, as broadcast in {@code MATCH_FINISHED.eloChanges}. */
    record EloSettlement(PlayerEloChange playerA, PlayerEloChange playerB) {
    }

    record PlayerEloChange(int eloBefore, int eloAfter, int eloDelta) {
    }
}
