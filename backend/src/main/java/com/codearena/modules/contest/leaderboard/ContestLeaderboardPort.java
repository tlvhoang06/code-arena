package com.codearena.modules.contest.leaderboard;

import java.util.Optional;

/**
 * Public integration port for the contest scoring flow (Task #25) to notify connected clients
 * whenever a participant's score or penalty changes (Task #26, api-contract §9.4).
 */
public interface ContestLeaderboardPort {

    /**
     * Looks up a participant's current 1-based rank in {@code contestId} before updating their score,
     * so the caller can supply {@code previousRank} to {@link #publishScoreUpdate}.
     */
    Optional<Integer> findParticipantRank(long contestId, long userId);

    /**
     * Schedules an after-commit {@code CONTEST_LEADERBOARD_UPDATED} broadcast to
     * {@code /topic/contest/{contestId}}. The leaderboard snapshot is queried after the caller's
     * transaction commits so concurrent updates are visible and notification failures cannot roll back
     * the score change.
     *
     * @param previousRank 1-based rank before the score change, or {@code null} if this is the participant's first score
     */
    void publishScoreUpdate(long contestId, long userId, Integer previousRank);
}
