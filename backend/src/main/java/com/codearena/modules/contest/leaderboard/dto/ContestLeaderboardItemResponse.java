package com.codearena.modules.contest.leaderboard.dto;

import java.time.Instant;

/**
 * Single row returned by {@code GET /api/contests/{id}/leaderboard} (api-contract §8.7).
 */
public record ContestLeaderboardItemResponse(
        long rank,
        Long userId,
        String username,
        String displayName,
        int totalScore,
        int penaltyMinutes,
        int solvedCount,
        Instant lastAcceptedAt
) {
}
