package com.codearena.modules.contest.leaderboard.event;

import com.codearena.modules.contest.leaderboard.dto.ContestTopicPayloads;

/**
 * Application event emitted when a contest participant's leaderboard position updates.
 * Handled after transaction commit by {@link com.codearena.modules.contest.leaderboard.ContestTopicPublisher}.
 */
public record ContestLeaderboardUpdatedEvent(
        long contestId,
        ContestTopicPayloads.ContestLeaderboardUpdated payload
) {
}
