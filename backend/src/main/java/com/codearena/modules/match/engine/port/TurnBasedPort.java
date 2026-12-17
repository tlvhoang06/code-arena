package com.codearena.modules.match.engine.port;

import com.codearena.modules.match.engine.ForfeitDeadline;
import com.codearena.modules.match.engine.MatchDecision;
import com.codearena.modules.match.entity.Match;

import java.time.Instant;
import java.util.List;

/**
 * Turn engine of TURN_BASED matches (Task #27, FR-11, api-contract 7.4), as seen by the match engine of Task #19.
 *
 * <p>The engine keeps one entry point for every match: the scheduler, the verdict callback and the admin finish
 * all go through {@code MatchFinalizer}, which takes the row lock of {@code matches}. For a TURN_BASED match it
 * asks this port instead of {@code MatchArbiter}: the port closes/opens turns ({@code match_turns}) under that
 * same lock and tells the finalizer whether the match is over. Hence turn changes and the end of the match are
 * serialized with every other event on the match, and happen exactly once.
 *
 * <p>Implemented by {@link com.codearena.modules.match.turnbased.TurnBasedEngine}.
 */
public interface TurnBasedPort {

    /**
     * What {@link #advance} would decide now, without writing anything and without a lock. Used by the scheduler
     * to take the lock only for the matches that need it.
     */
    MatchDecision preview(Match match, List<MatchSubmissionRecord> submissions,
                          ForfeitDeadline deadlineA, ForfeitDeadline deadlineB, Instant now);

    /**
     * Decides an IN_PROGRESS TURN_BASED match the caller has locked, in the caller's transaction: closes the
     * current turn and opens the next one when the turn is over ({@code TURN_CHANGED} after commit). On
     * {@link MatchDecision.Kind#FINISH} the turn is already closed and the caller finishes the match.
     */
    MatchDecision advance(Match lockedMatch, List<MatchSubmissionRecord> submissions,
                          ForfeitDeadline deadlineA, ForfeitDeadline deadlineB, Instant now);

    /**
     * The match ended for a reason decided outside the turns (admin finish, cancel): closes its ACTIVE turn, if
     * any, so no turn stays ACTIVE in an ended match. No-op when no turn is open.
     */
    void closeOpenTurn(Match lockedMatch, Instant now);

    /**
     * Checks that {@code userId} may submit now in this IN_PROGRESS TURN_BASED match: it is their turn, the turn
     * is not over and they have not already submitted in it (a SYSTEM_ERROR does not count).
     *
     * @throws com.codearena.modules.match.exception.MatchConflictException 409 otherwise (api-contract 6.1, 7.4)
     */
    void requireTurnOf(Match match, long userId, Instant now);
}
