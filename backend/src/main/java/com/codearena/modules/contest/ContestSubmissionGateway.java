package com.codearena.modules.contest;

import java.time.Instant;

/**
 * Public entry point of the contest module for the submission module. It lets the submission module check a
 * {@code contestId} and report verdicts without importing anything internal of the contest module.
 *
 * <p>Expected integration in {@code POST /api/submissions} (api-contract §6.1, §8.5):
 * <ol>
 *   <li>before storing a submission with a {@code contestId}: {@link #requireSubmittable}, with the
 *       {@code submittedAt} that will be stored, so the check and the scoring use the same instant;</li>
 *   <li>after its verdict is <b>committed</b>: {@link #onSubmissionJudged}. It never throws.</li>
 * </ol>
 */
public interface ContestSubmissionGateway {

    /**
     * Checks that {@code userId} may submit {@code problemId} to {@code contestId} at {@code submittedAt}.
     *
     * @throws com.codearena.common.api.ApiException 404 unknown contest; 400 contest not started or over, or
     *                                               the problem is not part of the contest; 403 not registered
     */
    void requireSubmittable(long contestId, long userId, long problemId, Instant submittedAt);

    /**
     * A submission of {@code userId} in {@code contestId} got its verdict: recompute their score and update the
     * leaderboard. Only submissions made between {@code start_time} and {@code end_time} count, so a verdict
     * that arrives after the end still counts for a submission made in time, and nothing later ever does.
     */
    void onSubmissionJudged(long contestId, long userId);
}
