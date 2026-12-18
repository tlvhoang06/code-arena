package com.codearena.modules.contest.leaderboard.event;

/**
 * Lightweight event emitted when a contest participant's score changes.
 * The leaderboard snapshot is queried after commit by
 * {@link com.codearena.modules.contest.leaderboard.ContestTopicPublisher}.
 */
public record ContestLeaderboardUpdatedEvent(
        long contestId,
        long userId,
        Integer previousRank
) {
}
