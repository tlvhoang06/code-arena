package com.codearena.modules.contest.leaderboard.dto;

/**
 * Single row returned by {@code GET /api/leaderboard} (api-contract §8.6).
 */
public record GlobalLeaderboardItemResponse(
        long rank,
        Long userId,
        String username,
        String displayName,
        int eloRating,
        String rankTitle,
        int winsCount,
        int lossesCount,
        int drawsCount
) {
}
