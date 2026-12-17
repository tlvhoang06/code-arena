package com.codearena.modules.match.turnbased;

import com.codearena.modules.match.entity.MatchTurn;
import com.codearena.modules.match.entity.MatchTurnStatus;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * The turns of one match in play order, and what the rules derive from them. Reads the turns live (no cached
 * value), so closing a turn is seen at once by the next question.
 */
final class TurnHistory {

    private final List<MatchTurn> turns;

    private TurnHistory(List<MatchTurn> turns) {
        this.turns = turns;
    }

    static TurnHistory of(List<MatchTurn> turns) {
        return new TurnHistory(turns.stream().sorted(Comparator.comparing(MatchTurn::getTurnNumber)).toList());
    }

    List<MatchTurn> turns() {
        return turns;
    }

    /** The turn being played: always the last one, while it is ACTIVE. */
    Optional<MatchTurn> active() {
        return last().filter(MatchTurn::isActive);
    }

    Optional<MatchTurn> last() {
        return turns.isEmpty() ? Optional.empty() : Optional.of(turns.get(turns.size() - 1));
    }

    /**
     * api-contract 7.4.1: the SKIPPED turns in a row of this player only, counted back from their latest closed
     * turn and stopping at a SUBMITTED one. The ACTIVE turn does not count.
     */
    int consecutiveSkips(long playerId) {
        int skips = 0;
        for (int i = turns.size() - 1; i >= 0; i--) {
            MatchTurn turn = turns.get(i);
            if (turn.getPlayerId() != playerId || turn.isActive()) {
                continue;
            }
            if (turn.getStatus() != MatchTurnStatus.SKIPPED) {
                break;
            }
            skips++;
        }
        return skips;
    }
}
