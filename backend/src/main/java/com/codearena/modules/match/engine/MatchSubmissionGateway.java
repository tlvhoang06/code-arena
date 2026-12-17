package com.codearena.modules.match.engine;

/**
 * Public entry point of the match module for the submission module (Task #10). It lets the submission
 * module validate a {@code matchId} and report judging results without importing anything internal of
 * the match module, and keeps the match module from touching the judging pipeline.
 *
 * <p>Expected integration in {@code POST /api/submissions} (api-contract 6.1):
 * <ol>
 *   <li>before storing a submission with a {@code matchId}: {@link #requireSubmittableProblem} (its
 *       exceptions are already the 403/404/409 of the contract) and store the returned problem id;</li>
 *   <li>after that submission is <b>committed</b>: {@link #onSubmissionCreated};</li>
 *   <li>after its verdict (COMPLETED or SYSTEM_ERROR) is <b>committed</b>: {@link #onSubmissionJudged}.</li>
 * </ol>
 * Steps 2 and 3 never throw. Calling them after commit matters: the engine reads the submissions back from
 * the database. A missed call is not fatal: the match scheduler re-checks every running match each second.
 */
public interface MatchSubmissionGateway {

    /**
     * Checks that {@code userId} may submit to {@code matchId} right now.
     *
     * <p>In a TURN_BASED match (Task #27) the caller must also be the player of the current turn, before its
     * deadline, with no submission of that turn yet (a SYSTEM_ERROR does not count): otherwise 409.
     *
     * @return the problem id of the match, to store on the submission
     * @throws com.codearena.common.api.ApiException 404 unknown match, 403 not a player of the match,
     *                                               409 match not IN_PROGRESS, its time is over, or (TURN_BASED)
     *                                               not the caller's turn / turn over / already submitted
     */
    long requireSubmittableProblem(long matchId, long userId);

    /** Tells the opponent that {@code userId} submitted ({@code OPPONENT_SUBMITTED}, no code, no verdict). */
    void onSubmissionCreated(long matchId, long userId);

    /**
     * A submission of the match got its verdict: decide the match if possible (GĐ-02); in a TURN_BASED match a
     * verdict other than ACCEPTED ends the turn.
     */
    void onSubmissionJudged(long matchId);
}
